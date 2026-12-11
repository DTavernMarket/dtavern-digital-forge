import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { switchMap } from 'rxjs';
import { getFirebaseErrorMessage } from '../../models/firebase-error-handler';
import { MENSAGEM_USERNAME, sanitizarUsername, usernameValido } from '../../models/username';
import { AuthService } from '../../services/auth.service';
import { ContaService, ContaUsuario } from '../../services/conta.service';

@Component({
  selector: 'app-conta',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    @if (estado() === 'encerrada' || estado() === 'ausente') {
      <div class="folha">
        <section class="secao-folha">
          <div>
            <h1 class="titulo-secao">Encerrar o login</h1>
          </div>
          <div class="space-y-4">
            <p class="text-sm leading-relaxed text-midnight-brown/80">
              @if (estado() === 'encerrada') {
                Esta conta foi encerrada na plataforma. Você pode concluir a remoção do login.
              } @else {
                Não há dados desta conta na plataforma. Se o cadastro não chegou a ser concluído, volte para criar a conta.
                Confirmar abaixo remove o login.
              }
            </p>
            @if (estado() === 'ausente') {
              <a routerLink="/cadastro" class="inline-block text-sm font-medium text-tavern-wood underline underline-offset-4">Voltar ao cadastro</a>
            }
            @if (erroExclusao) {
              <p class="aviso-erro">{{ erroExclusao }}</p>
            }
            <button type="button" (click)="abrirExclusao()" [disabled]="excluindo()" class="botao-perigo-cheio">Concluir exclusão</button>
          </div>
        </section>
      </div>
    } @else {
      <header class="mb-6 flex items-center gap-4 sm:gap-5">
        <span class="selo h-16 w-16 text-2xl sm:h-20 sm:w-20 sm:text-3xl" aria-hidden="true">{{ inicial() }}</span>
        <div class="min-w-0">
          <h1 class="truncate font-medieval text-2xl font-bold text-scroll-beige sm:text-3xl">
            @if (carregando()) { Minha conta } @else { {{ nomeOriginal || 'Minha conta' }} }
          </h1>
          @if (!carregando()) {
            <p class="mt-0.5 truncate text-sm text-scroll-beige/80">&#64;{{ usernameOriginal }}</p>
            @if (membroDesde) {
              <p class="text-xs text-scroll-beige/55">Na taverna desde {{ membroDesde }}</p>
            }
          } @else {
            <span class="campo-skeleton mt-2 block h-4 w-48 rounded" aria-hidden="true"></span>
          }
        </div>
      </header>

      @if (erroGeral) {
        <p class="mb-4 rounded-lg bg-[#8b2a1e]/15 px-4 py-3 text-sm text-red-200">{{ erroGeral }}</p>
      }

      <div class="folha">
        <section class="secao-folha" aria-labelledby="titulo-dados">
          <div>
            <h2 id="titulo-dados" class="titulo-secao">Dados pessoais</h2>
            <p class="explicacao-secao">Seu nome e o username aparecem para quem compra e para quem vende.</p>
          </div>
          <form (ngSubmit)="salvarDados()" class="space-y-5" [attr.aria-busy]="carregando()">
            <div>
              <label class="rotulo" for="nomeCompleto">Nome completo</label>
              <input id="nomeCompleto" name="nomeCompleto" type="text" maxlength="200" required autocomplete="name" [ngModel]="nomeCompleto" (ngModelChange)="nomeCompleto = $event; limparAvisosDados()" [readonly]="carregando()" [class.campo-skeleton]="carregando()" class="campo" />
            </div>
            <div class="grid gap-5 sm:grid-cols-2">
              <div>
                <label class="rotulo" for="username">Username</label>
                <input id="username" name="username" type="text" maxlength="100" required autocapitalize="none" spellcheck="false" [ngModel]="username" (ngModelChange)="username = $event; limparAvisosDados()" [readonly]="carregando()" [class.campo-skeleton]="carregando()" class="campo" aria-describedby="ajuda-username" />
                <p id="ajuda-username" class="ajuda">Letras minúsculas, números e hífens, de 3 a 100 caracteres.</p>
              </div>
              <div>
                <label class="rotulo" for="dataNascimento">Data de nascimento</label>
                <input id="dataNascimento" name="dataNascimento" type="date" required [max]="dataMaxima" [ngModel]="dataNascimento" (ngModelChange)="dataNascimento = $event; limparAvisosDados()" [readonly]="carregando()" [class.campo-skeleton]="carregando()" class="campo [color-scheme:light]" />
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
              <button type="submit" [disabled]="carregando() || salvandoDados() || !dadosAlterados()" class="botao-principal">
                {{ salvandoDados() ? 'Salvando...' : 'Salvar dados' }}
              </button>
              @if (mensagemDados) { <p class="aviso-ok">{{ mensagemDados }}</p> }
              @if (avisoDados) { <p class="aviso-atencao">{{ avisoDados }}</p> }
              @if (erroDados) { <p class="aviso-erro">{{ erroDados }}</p> }
            </div>
          </form>
        </section>

        <section class="secao-folha" aria-labelledby="titulo-email">
          <div>
            <h2 id="titulo-email" class="titulo-secao">E-mail</h2>
            <p class="explicacao-secao">Usado para entrar e para receber os avisos das suas compras.</p>
          </div>
          <form (ngSubmit)="alterarEmail()" class="space-y-5">
            <div>
              <span class="rotulo">E-mail atual</span>
              @if (carregando()) {
                <span class="campo-skeleton block h-5 w-56 rounded" aria-hidden="true"></span>
              } @else {
                <p class="break-all text-midnight-brown">{{ emailAtual || 'Não informado' }}</p>
              }
            </div>
            <div class="grid gap-5 sm:grid-cols-2">
              <div [class.sm:col-span-2]="!usaSenha()">
                <label class="rotulo" for="novoEmail">Novo e-mail</label>
                <input id="novoEmail" name="novoEmail" type="email" required autocomplete="email" [(ngModel)]="novoEmail" class="campo" />
              </div>
              @if (usaSenha()) {
                <div>
                  <label class="rotulo" for="senhaEmail">Senha atual</label>
                  <input id="senhaEmail" name="senhaEmail" type="password" autocomplete="current-password" [(ngModel)]="senhaEmail" class="campo" />
                </div>
              }
            </div>
            @if (!usaSenha()) {
              <p class="ajuda">Esta conta entrou por outro provedor. Se o login pedir confirmação recente, entre de novo e tente outra vez.</p>
            }
            @if (emailPendente) {
              <p class="rounded-lg border border-brass-accent/40 bg-candlelight-gold/20 px-4 py-3 text-sm text-midnight-brown">
                Enviamos um link de confirmação para <strong class="break-all">{{ emailPendente }}</strong>. A troca só vale depois que você clicar nele.
              </p>
            }
            <div class="flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
              <button type="submit" [disabled]="carregando() || salvandoEmail() || !emailAlterado()" class="botao-secundario">
                {{ salvandoEmail() ? 'Enviando...' : 'Alterar e-mail' }}
              </button>
              @if (mensagemEmail) { <p class="aviso-ok">{{ mensagemEmail }}</p> }
              @if (erroEmail) { <p class="aviso-erro">{{ erroEmail }}</p> }
            </div>
          </form>
        </section>

        <section class="secao-folha" aria-labelledby="titulo-senha">
          <div>
            <h2 id="titulo-senha" class="titulo-secao">Senha</h2>
            <p class="explicacao-secao">Pelo menos 6 caracteres.</p>
          </div>
          @if (usaSenha()) {
            <form (ngSubmit)="alterarSenha()" class="space-y-5">
              <div class="sm:w-1/2 sm:pr-2.5">
                <label class="rotulo" for="senhaAtual">Senha atual</label>
                <input id="senhaAtual" name="senhaAtual" type="password" autocomplete="current-password" [(ngModel)]="senhaAtual" class="campo" />
              </div>
              <div class="grid gap-5 sm:grid-cols-2">
                <div>
                  <label class="rotulo" for="novaSenha">Nova senha</label>
                  <input id="novaSenha" name="novaSenha" type="password" autocomplete="new-password" minlength="6" [(ngModel)]="novaSenha" class="campo" />
                </div>
                <div>
                  <label class="rotulo" for="confirmarSenha">Repita a nova senha</label>
                  <input id="confirmarSenha" name="confirmarSenha" type="password" autocomplete="new-password" [(ngModel)]="confirmarSenha" class="campo" />
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
                <button type="submit" [disabled]="carregando() || salvandoSenha() || !senhaAlterada()" class="botao-secundario">
                  {{ salvandoSenha() ? 'Alterando...' : 'Alterar senha' }}
                </button>
                @if (mensagemSenha) { <p class="aviso-ok">{{ mensagemSenha }}</p> }
                @if (erroSenha) { <p class="aviso-erro">{{ erroSenha }}</p> }
              </div>
            </form>
          } @else {
            <p class="self-center text-sm text-midnight-brown/75">Esta conta não usa senha. A alteração é feita no provedor de login.</p>
          }
        </section>

        <section class="secao-folha" aria-labelledby="titulo-exclusao">
          <div>
            <h2 id="titulo-exclusao" class="titulo-secao text-[#8b2a1e]">Excluir conta</h2>
          </div>
          <div class="space-y-4">
            <p class="text-sm leading-relaxed text-midnight-brown/80">
              Sem compras nem vendas, a conta é apagada. Se houver, os dados pessoais saem e o histórico dos pedidos fica.
            </p>
            <button type="button" (click)="abrirExclusao()" [disabled]="carregando()" class="botao-perigo">Excluir conta</button>
          </div>
        </section>
      </div>
    }

    @if (modalExclusao()) {
      <div class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" (click)="fecharExclusao()">
        <div role="dialog" aria-modal="true" aria-labelledby="titulo-modal-exclusao" class="folha max-h-[90svh] w-full max-w-md overflow-y-auto p-6" (click)="$event.stopPropagation()">
          <h2 id="titulo-modal-exclusao" class="titulo-secao mb-3">Excluir sua conta?</h2>
          <p class="mb-5 text-sm leading-relaxed text-midnight-brown/80">
            Se você não tiver compras nem vendas, a conta, a loja e os produtos nunca vendidos serão apagados.
            Se houver compras ou vendas, o nome, o username, o e-mail, a data de nascimento e o login serão removidos;
            a loja e os produtos deixam de ficar ativos, e os pedidos permanecem.
            O e-mail e o username poderão ser usados em outra conta.
          </p>
          @if (usaSenha()) {
            <label class="rotulo" for="senhaExclusao">Senha atual</label>
            <input id="senhaExclusao" type="password" autocomplete="current-password" [(ngModel)]="senhaExclusao" class="campo mb-5" />
          }
          @if (erroExclusao) {
            <p class="aviso-erro mb-4">{{ erroExclusao }}</p>
          }
          <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" (click)="fecharExclusao()" class="botao-secundario">Manter conta</button>
            <button type="button" (click)="confirmarExclusao()" [disabled]="excluindo()" class="botao-perigo-cheio">
              {{ excluindo() ? 'Excluindo...' : 'Excluir conta' }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class ContaComponent implements OnInit {
  private authService = inject(AuthService);
  private contaService = inject(ContaService);
  private router = inject(Router);

  estado = signal<'carregando' | 'pronta' | 'encerrada' | 'ausente'>('carregando');

  carregando(): boolean {
    return this.estado() === 'carregando';
  }
  salvandoDados = signal(false);
  salvandoEmail = signal(false);
  salvandoSenha = signal(false);
  excluindo = signal(false);
  modalExclusao = signal(false);
  readonly dataMaxima = dataLocalDeHoje();

  nomeCompleto = '';
  username = '';
  dataNascimento = '';
  nomeOriginal = '';
  usernameOriginal = '';
  membroDesde = '';
  private nascimentoOriginal = '';
  dataCriacao = '';
  emailAtual = '';
  novoEmail = '';
  senhaEmail = '';
  senhaAtual = '';
  novaSenha = '';
  confirmarSenha = '';
  senhaExclusao = '';
  emailPendente = '';

  erroGeral = '';
  mensagemDados = '';
  avisoDados = '';
  erroDados = '';
  mensagemEmail = '';
  erroEmail = '';
  mensagemSenha = '';
  erroSenha = '';
  erroExclusao = '';

  ngOnInit() {
    this.authService.atualizarSessao().subscribe({
      next: () => this.carregar(),
      error: () => this.carregar()
    });
  }

  inicial(): string {
    return (this.nomeOriginal || this.usernameOriginal || '?').trim().charAt(0).toUpperCase() || '?';
  }

  usaSenha(): boolean {
    return this.authService.usaSenha();
  }

  limparAvisosDados() {
    this.mensagemDados = '';
    this.avisoDados = '';
    this.erroDados = '';
  }

  dadosAlterados(): boolean {
    return this.nomeCompleto.trim() !== this.nomeOriginal
      || sanitizarUsername(this.username) !== this.usernameOriginal
      || this.dataNascimento !== this.nascimentoOriginal;
  }

  emailAlterado(): boolean {
    return this.novoEmail.trim().length > 0 || this.senhaEmail.length > 0;
  }

  senhaAlterada(): boolean {
    return this.senhaAtual.length > 0 || this.novaSenha.length > 0 || this.confirmarSenha.length > 0;
  }

  salvarDados() {
    this.mensagemDados = '';
    this.avisoDados = '';
    this.erroDados = '';
    const nomeCompleto = this.nomeCompleto.trim();
    const username = sanitizarUsername(this.username);
    this.username = username;

    if (!nomeCompleto || !username || !this.dataNascimento) {
      this.erroDados = 'Preencha nome completo, username e data de nascimento.';
      return;
    }
    if (nomeCompleto.length > 200) {
      this.erroDados = 'O nome completo deve ter no máximo 200 caracteres.';
      return;
    }
    if (!usernameValido(username)) {
      this.erroDados = MENSAGEM_USERNAME;
      return;
    }
    if (this.dataNascimento > this.dataMaxima) {
      this.erroDados = 'A data de nascimento não pode ser futura.';
      return;
    }

    this.salvandoDados.set(true);
    this.contaService.atualizar({
      nomeCompleto,
      username,
      dataNascimento: this.dataNascimento
    }).subscribe({
      next: (resposta) => {
        this.preencher(resposta.usuario);
        if (resposta.aviso) {
          this.avisoDados = resposta.aviso;
        } else {
          this.mensagemDados = 'Dados salvos.';
        }
        this.salvandoDados.set(false);
      },
      error: (error) => {
        this.erroDados = mensagemDaApi(error, 'Não foi possível salvar os dados.');
        this.salvandoDados.set(false);
      }
    });
  }

  alterarEmail() {
    this.mensagemEmail = '';
    this.erroEmail = '';
    const email = this.novoEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.erroEmail = 'Informe um e-mail válido.';
      return;
    }
    if (email.toLowerCase() === this.emailAtual.toLowerCase()) {
      this.erroEmail = 'Informe um e-mail diferente do atual.';
      return;
    }

    this.salvandoEmail.set(true);
    this.contaService.emailDisponivel(email).pipe(
      switchMap(() => this.authService.solicitarAlteracaoEmail(email, this.senhaEmail))
    ).subscribe({
      next: () => {
        this.emailPendente = email;
        this.novoEmail = '';
        this.senhaEmail = '';
        this.mensagemEmail = '';
        this.salvandoEmail.set(false);
      },
      error: (error) => {
        this.erroEmail = mensagemDaApi(error, 'Não foi possível iniciar a alteração de e-mail.');
        this.salvandoEmail.set(false);
      }
    });
  }

  alterarSenha() {
    this.mensagemSenha = '';
    this.erroSenha = '';
    if (!this.usaSenha()) {
      this.erroSenha = 'Esta conta não usa senha. A alteração precisa ser feita no provedor de login.';
      return;
    }
    if (this.novaSenha.length < 6) {
      this.erroSenha = 'A senha precisa ter pelo menos 6 caracteres.';
      return;
    }
    if (this.novaSenha !== this.confirmarSenha) {
      this.erroSenha = 'A confirmação da senha não confere.';
      return;
    }

    this.salvandoSenha.set(true);
    this.authService.alterarSenha(this.senhaAtual, this.novaSenha).subscribe({
      next: () => {
        this.senhaAtual = '';
        this.novaSenha = '';
        this.confirmarSenha = '';
        this.mensagemSenha = 'Senha alterada.';
        this.salvandoSenha.set(false);
      },
      error: (error) => {
        this.erroSenha = mensagemDaApi(error, 'Não foi possível alterar a senha.');
        this.salvandoSenha.set(false);
      }
    });
  }

  abrirExclusao() {
    this.erroExclusao = '';
    this.senhaExclusao = '';
    this.modalExclusao.set(true);
  }

  fecharExclusao() {
    if (this.excluindo()) {
      return;
    }
    this.modalExclusao.set(false);
  }

  confirmarExclusao() {
    this.erroExclusao = '';
    this.excluindo.set(true);
    this.authService.confirmarSenhaAtual(this.senhaExclusao).pipe(
      switchMap(() => this.contaService.excluir())
    ).subscribe({
      next: () => {
        this.authService.logout().subscribe({
          next: () => this.router.navigate(['/']),
          error: () => this.router.navigate(['/'])
        });
      },
      error: (error) => {
        this.erroExclusao = mensagemDaApi(error, 'Não foi possível excluir a conta. Tente de novo.');
        this.excluindo.set(false);
      }
    });
  }

  private carregar() {
    this.contaService.obter().subscribe({
      next: (conta) => {
        this.preencher(conta);
        this.estado.set('pronta');
        this.sincronizarSeNecessario(conta);
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 403) {
          this.estado.set('encerrada');
          return;
        }
        if (error.status === 404) {
          this.estado.set('ausente');
          return;
        }
        if (error.status === 401) {
          this.router.navigate(['/login'], { queryParams: { returnUrl: '/conta' } });
          return;
        }
        this.erroGeral = mensagemDaApi(error, 'Não foi possível carregar a conta.');
        this.estado.set('pronta');
      }
    });
  }

  private sincronizarSeNecessario(conta: ContaUsuario) {
    const emailFirebase = this.authService.getCurrentUser()?.email;
    if (!emailFirebase || emailFirebase.toLowerCase() === (conta.email || '').toLowerCase()) {
      return;
    }
    this.contaService.sincronizarEmail().subscribe({
      next: (atualizada) => {
        this.preencher(atualizada);
        this.emailPendente = '';
        this.mensagemEmail = 'E-mail atualizado.';
      },
      error: (error) => {
        this.erroEmail = mensagemDaApi(error, 'O e-mail foi confirmado no login, mas não foi possível atualizar a conta.');
      }
    });
  }

  private preencher(conta: ContaUsuario) {
    this.nomeCompleto = conta.nomeCompleto || '';
    this.username = conta.username || '';
    this.dataNascimento = (conta.dataNascimento || '').slice(0, 10);
    this.nomeOriginal = this.nomeCompleto.trim();
    this.usernameOriginal = sanitizarUsername(this.username);
    this.nascimentoOriginal = this.dataNascimento;
    this.dataCriacao = formatarDataHora(conta.dataCriacao);
    this.membroDesde = mesEAno(conta.dataCriacao);
    this.emailAtual = conta.email || '';
  }
}

function dataLocalDeHoje(): string {
  const hoje = new Date();
  const mes = String(hoje.getMonth() + 1).padStart(2, '0');
  const dia = String(hoje.getDate()).padStart(2, '0');
  return `${hoje.getFullYear()}-${mes}-${dia}`;
}

function formatarDataHora(valor: string): string {
  if (!valor) {
    return '';
  }
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) {
    return valor;
  }
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(data);
}

function mesEAno(valor: string): string {
  const data = valor ? new Date(valor) : null;
  if (!data || Number.isNaN(data.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(data);
}

function mensagemDaApi(
  error: { error?: { detalhes?: string; mensagem?: string; message?: string } | string; code?: string; message?: string },
  fallback: string
): string {
  const corpo = error?.error;
  if (typeof corpo === 'string' && corpo.trim()) {
    return corpo;
  }
  if (corpo && typeof corpo === 'object') {
    return corpo.detalhes
      || corpo.mensagem
      || corpo.message
      || (error?.code ? getFirebaseErrorMessage(error.code) : '')
      || error?.message
      || fallback;
  }
  return (error?.code ? getFirebaseErrorMessage(error.code) : '')
    || error?.message
    || fallback;
}
