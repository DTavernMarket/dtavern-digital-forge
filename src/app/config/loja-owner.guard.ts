import { inject } from '@angular/core';
import { Router, CanActivateFn, ActivatedRouteSnapshot } from '@angular/router';
import { ArtesaoService } from '../services/artesao.service';
import { map, take, catchError, of } from 'rxjs';

/**
 * Protege rotas de gestão da loja. Deve ser usado junto com authGuard:
 * canActivate: [authGuard, lojaOwnerGuard]
 *
 * O papel vem dos dados, não do token: consulta a loja ativa da conta (GET /lojas/me).
 * - Sem loja: leva para /criar-loja.
 * - Rota com :dominio de outra loja: leva para /conta/loja (a loja da própria conta).
 *
 * É só conveniência de navegação: quem garante a permissão é o backend (403).
 */
export const lojaOwnerGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const router = inject(Router);
  const artesaoService = inject(ArtesaoService);

  const dominioDaRota = route.paramMap.get('dominio') ?? route.parent?.paramMap.get('dominio');

  return artesaoService.getMeLoja().pipe(
    take(1),
    map((loja) => {
      if (!dominioDaRota || dominioDaRota === loja.dominio) {
        return true;
      }
      return router.createUrlTree(['/conta/loja']);
    }),
    catchError(() => of(router.createUrlTree(['/criar-loja'])))
  );
};
