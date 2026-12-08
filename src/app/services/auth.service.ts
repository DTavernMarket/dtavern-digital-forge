// src/app/services/auth.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  EmailAuthProvider,
  applyActionCode,
  confirmPasswordReset,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  verifyBeforeUpdateEmail,
  User as FirebaseUser
} from 'firebase/auth';
import { BehaviorSubject, Observable, from, of, throwError } from 'rxjs';
import { filter, map, switchMap, take, tap, catchError } from 'rxjs/operators';
import { auth } from '../config/firebase.config';
import { User } from '../models/auth.model';
import { environment } from '../../environment/environment';
import { sanitizarUsername } from '../models/username';

export interface SessaoLogin {
  user: User;
  emailVerified: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);

  private currentUserSubject = new BehaviorSubject<User | null>(null);
  currentUser$ = this.currentUserSubject.asObservable();

  private idTokenSubject = new BehaviorSubject<string | null>(null);
  idToken$ = this.idTokenSubject.asObservable();

  private initializedSubject = new BehaviorSubject<boolean>(false);
  initialized$ = this.initializedSubject.asObservable();

  constructor() {
    this.initAuthListener();
  }

  /**
   * Inicializa o listener de autenticação do Firebase.
   * Sempre que a aplicação iniciar (incluindo refresh de página), este método
   * ouve o evento onAuthStateChanged. Se houver um usuário autenticado, força
   * imediatamente a obtenção de um novo ID Token chamando getIdToken(true),
   * garantindo que o token em memória seja sempre válido e atualizado.
   * O token é mantido apenas em memória (via BehaviorSubject), nunca em localStorage.
   */
  private initAuthListener() {
    onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      if (firebaseUser) {
        try {
          // Forçar refresh do token para garantir que está válido e atualizado
          // O parâmetro true força a obtenção de um novo token do servidor
          const token = await firebaseUser.getIdToken(true);

          // Converter FirebaseUser para User do modelo da aplicação
          const user: User = {
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName || null,
            photoURL: firebaseUser.photoURL || null
          };

          // Só atualizar o estado após o refresh bem-sucedido
          // Isso garante que o usuário só seja considerado logado com token válido
          this.currentUserSubject.next(user);
          this.idTokenSubject.next(token);
        } catch (error) {
          // Se a obtenção do token falhar (refresh token inválido, sessão revogada, etc.),
          // deslogar o usuário de forma limpa
          console.error('Erro ao obter token atualizado:', error);
          this.currentUserSubject.next(null);
          this.idTokenSubject.next(null);

          // Tentar fazer signOut para limpar o estado do Firebase
          try {
            await signOut(auth);
          } catch (signOutError) {
            console.error('Erro ao fazer signOut após falha no token:', signOutError);
          }
        }
      } else {
        // Não há usuário autenticado - definir estado como deslogado
        this.currentUserSubject.next(null);
        this.idTokenSubject.next(null);
      }

      // Marcar como inicializado após processar o estado de autenticação
      // Isso permite que a UI aguarde a inicialização antes de considerar o estado
      this.initializedSubject.next(true);
    });
  }

  /**
   * Verifica se o serviço de autenticação foi inicializado.
   * Útil para aguardar a reidratação da sessão antes de verificar autenticação.
   */
  isInitialized(): boolean {
    return this.initializedSubject.value;
  }

  /**
   * Login com email e senha
   * Após o login bem-sucedido, força o refresh do token para garantir que está atualizado
   */
  login(email: string, password: string): Observable<SessaoLogin> {
    return from(signInWithEmailAndPassword(auth, email, password)).pipe(
      switchMap((cred) => {
        // Forçar refresh do token após login para garantir que está atualizado
        return from(cred.user.getIdToken(true)).pipe(
          tap((token) => {
            const user: User = {
              uid: cred.user.uid,
              email: cred.user.email,
              displayName: cred.user.displayName || null
            };

            this.idTokenSubject.next(token);
            this.currentUserSubject.next(user);
          }),
          map(() => {
            const user: User = {
              uid: cred.user.uid,
              email: cred.user.email,
              displayName: cred.user.displayName || null
            };
            return { user, emailVerified: cred.user.emailVerified };
          }),
          catchError((error) => {
            console.error('Erro ao obter token após login:', error);
            // Se falhar ao obter token, fazer signOut
            signOut(auth).catch(signOutError => {
              console.error('Erro ao fazer signOut após falha no token:', signOutError);
            });
            throw error;
          })
        );
      })
    );
  }

  logout(): Observable<void> {
    return from(signOut(auth)).pipe(
      tap(() => {
        this.currentUserSubject.next(null);
        this.idTokenSubject.next(null);
      })
    );
  }


  cadastrar(
    nomeCompleto: string,
    username: string,
    dataNascimento: string,
    email: string,
    password: string,
    documentosAceitos: number[]
  ): Observable<void> {
    const emailLimpo = email.trim();
    const usernameLimpo = sanitizarUsername(username);
    const nomeCompletoLimpo = nomeCompleto.trim();

    // 1) O backend valida tudo (aceite, username, e-mail) ANTES de criar o login no Firebase,
    //    grava a conta e os aceites, e desfaz o login se algo falhar. Assim não sobra login
    //    sem conta quando o cadastro é recusado.
    return this.http.post<void>(`${environment.apiBaseUrl}/client/usuarios`, {
      nomeCompleto: nomeCompletoLimpo,
      username: usernameLimpo,
      dataNascimento,
      email: emailLimpo,
      senha: password,
      // Ids das versões vigentes dos documentos legais aceitas no formulário
      documentosAceitos
    }).pipe(
      // 2) Conta criada: entra com o login novo e envia o e-mail de confirmação.
      switchMap(() => from(signInWithEmailAndPassword(auth, emailLimpo, password))),
      switchMap((cred) => from(cred.user.getIdToken(true)).pipe(
        switchMap((token) => {
          this.idTokenSubject.next(token);
          this.currentUserSubject.next({
            uid: cred.user.uid,
            email: cred.user.email || emailLimpo,
            displayName: cred.user.displayName || usernameLimpo
          });
          return from(sendEmailVerification(cred.user, {
            url: this.urlDaAplicacao('/login'),
            handleCodeInApp: true
          }));
        })
      ))
    );
  }

  reenviarConfirmacao(): Observable<void> {
    const usuario = auth.currentUser;
    if (!usuario) {
      return throwError(() => new Error('Faça login para reenviar o e-mail de confirmação.'));
    }

    return from(sendEmailVerification(usuario, {
      url: this.urlDaAplicacao('/confirmar-conta'),
      handleCodeInApp: true
    }));
  }

  confirmarEmail(oobCode: string): Observable<void> {
    return from(applyActionCode(auth, oobCode)).pipe(
      switchMap(() => {
        const usuario = auth.currentUser;
        if (!usuario) {
          return of(undefined);
        }
        return from(usuario.reload()).pipe(map(() => undefined));
      })
    );
  }

  resetarSenha(email: string): Observable<void> {
    const emailLimpo = email?.trim();

    // Validação básica de e-mail antes de chamar o Firebase
    if (!emailLimpo) {
      return throwError(() => new Error('E-mail é obrigatório para redefinir a senha.'));
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailLimpo)) {
      return throwError(() => new Error('Informe um e-mail válido para redefinir a senha.'));
    }

    return from(sendPasswordResetEmail(auth, emailLimpo, {
      url: this.urlDaAplicacao('/login'),
      handleCodeInApp: true
    })).pipe(
      catchError((error) => {
        console.error('Erro ao enviar e-mail de redefinição de senha:', error);
        return throwError(() => error);
      })
    );
  }

  definirNovaSenha(oobCode: string, novaSenha: string): Observable<void> {
    return from(confirmPasswordReset(auth, oobCode, novaSenha));
  }

  usaSenha(): boolean {
    return !!auth.currentUser?.providerData?.some((provedor) => provedor.providerId === 'password');
  }

  confirmarSenhaAtual(senhaAtual: string): Observable<void> {
    if (!this.usaSenha()) {
      return of(undefined);
    }
    return this.reautenticar(senhaAtual);
  }

  atualizarSessao(): Observable<void> {
    const usuario = auth.currentUser;
    if (!usuario) {
      return of(undefined);
    }

    return from(usuario.reload()).pipe(
      switchMap(() => from(usuario.getIdToken(true))),
      tap((token) => {
        this.idTokenSubject.next(token);
        this.currentUserSubject.next({
          uid: usuario.uid,
          email: usuario.email,
          displayName: usuario.displayName,
          photoURL: usuario.photoURL
        });
      }),
      map(() => undefined)
    );
  }

  alterarSenha(senhaAtual: string, novaSenha: string): Observable<void> {
    const usuario = auth.currentUser;
    if (!usuario) {
      return throwError(() => new Error('Faça login novamente para continuar.'));
    }
    if (!this.usaSenha()) {
      return throwError(() => new Error('Esta conta não usa senha. A alteração precisa ser feita no provedor de login.'));
    }

    return this.reautenticar(senhaAtual).pipe(
      switchMap(() => from(updatePassword(usuario, novaSenha)))
    );
  }

  solicitarAlteracaoEmail(novoEmail: string, senhaAtual: string): Observable<void> {
    const usuario = auth.currentUser;
    if (!usuario) {
      return throwError(() => new Error('Faça login novamente para continuar.'));
    }

    const emailLimpo = novoEmail.trim();
    const enviar = () => from(verifyBeforeUpdateEmail(usuario, emailLimpo, {
      url: this.urlDaAplicacao('/conta'),
      handleCodeInApp: false
    }));

    if (!this.usaSenha()) {
      return enviar();
    }

    return this.reautenticar(senhaAtual).pipe(switchMap(() => enviar()));
  }

  private reautenticar(senhaAtual: string): Observable<void> {
    const usuario = auth.currentUser;
    if (!usuario?.email) {
      return throwError(() => new Error('Faça login novamente para continuar.'));
    }
    if (!senhaAtual) {
      return throwError(() => new Error('Informe a senha atual para continuar.'));
    }

    const credencial = EmailAuthProvider.credential(usuario.email, senhaAtual);
    return from(reauthenticateWithCredential(usuario, credencial)).pipe(
      map(() => undefined),
      catchError((error) => {
        // Aqui o e-mail vem da sessão; só a senha foi digitada. Não reaproveitar a mensagem do login.
        if (error?.code === 'auth/invalid-credential' || error?.code === 'auth/wrong-password') {
          return throwError(() => new Error('Senha atual incorreta. Confira e tente de novo.'));
        }
        return throwError(() => error);
      })
    );
  }

  private urlDaAplicacao(caminho: string): string {
    return `${window.location.origin}${caminho}`;
  }

  /**
   * Retorna o usuário atual de forma síncrona (valor atual do BehaviorSubject)
   * Útil para guards e verificações rápidas
   */
  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  /**
   * Retorna um Observable do usuário atual (apenas quando não for null)
   * Útil para componentes que precisam reagir a mudanças de estado
   */
  getCurrentUser$(): Observable<User> {
    return this.currentUser$.pipe(
      filter(user => user !== null)
    ) as Observable<User>;
  }

  /**
   * Token atual, uma vez só (completa). Cada chamada HTTP monta a requisição em cima dele:
   * se continuasse emitindo, toda renovação do token repetiria requisições antigas, inclusive
   * de telas que já foram fechadas (ex.: o GET /lojas/me de /criar-loja levando para /conta/loja).
   */
  getCurrentToken(): Observable<string> {
    return this.idToken$.pipe(
      filter((token): token is string => token !== null),
      take(1)
    );
  }

  /** O e-mail da conta logada já foi confirmado (link enviado no cadastro). */
  emailConfirmado(): boolean {
    return auth.currentUser?.emailVerified ?? false;
  }

}