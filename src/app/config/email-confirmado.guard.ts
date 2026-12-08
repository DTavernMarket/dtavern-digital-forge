import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Exige o e-mail confirmado (ex.: para criar loja). Usar depois do authGuard.
 * Se ainda não estiver confirmado, recarrega a sessão uma vez (a pessoa pode ter clicado no link
 * em outra aba) e, se continuar sem confirmação, leva para /confirmar-conta.
 * O backend também recusa (403 EMAIL_NAO_CONFIRMADO); este guard só evita a tela quebrada.
 */
export const emailConfirmadoGuard: CanActivateFn = (): boolean | Observable<boolean | UrlTree> => {
  const authService = inject(AuthService);
  const router = inject(Router);
  if (authService.emailConfirmado()) {
    return true;
  }
  const paraConfirmar = () => router.createUrlTree(['/confirmar-conta'], {
    queryParams: { email: authService.getCurrentUser()?.email ?? null }
  });
  return authService.atualizarSessao().pipe(
    map(() => authService.emailConfirmado() ? true : paraConfirmar()),
    catchError(() => of(paraConfirmar()))
  );
};
