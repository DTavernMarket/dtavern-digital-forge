import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { ArtesaoService } from '../services/artesao.service';
import { map, take, catchError, of } from 'rxjs';

/**
 * Protege rotas de gestão da loja. Deve ser usado junto com authGuard:
 * canActivate: [authGuard, lojaOwnerGuard]
 *
 * O papel vem dos dados, não do token: consulta a loja ativa da conta (GET /lojas/me).
 * Sem loja, leva para /criar-loja.
 *
 * É só conveniência de navegação: quem garante a permissão é o backend (403).
 */
export const lojaOwnerGuard: CanActivateFn = () => {
  const router = inject(Router);
  const artesaoService = inject(ArtesaoService);

  return artesaoService.getMeLoja().pipe(
    take(1),
    map(() => true),
    catchError(() => of(router.createUrlTree(['/criar-loja'])))
  );
};
