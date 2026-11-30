import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';
import { DocumentosLegaisService } from '../services/documentos-legais.service';

/** Rota da tela de aceite bloqueante. */
export const ROTA_ACEITE_DOCUMENTOS = '/aceitar-documentos';

/** Só aceita caminhos internos (evita redirecionar para outro site via returnUrl). */
export function destinoSeguro(url: string | null | undefined): string {
  return url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith(ROTA_ACEITE_DOCUMENTOS)
    ? url
    : '/';
}

/** UrlTree da tela de aceite, guardando para onde a pessoa ia. */
export function urlTelaDeAceite(router: Router, returnUrl: string): UrlTree {
  return router.createUrlTree([ROTA_ACEITE_DOCUMENTOS], {
    queryParams: { returnUrl: destinoSeguro(returnUrl) }
  });
}

/**
 * Leva para a tela de aceite quando a conta tem documento legal pendente (versão vigente não
 * aceita). Usar depois do authGuard: canActivate: [authGuard, aceiteDocumentosGuard].
 * O backend também bloqueia (403 ACEITE_PENDENTE); este guard só evita a tela quebrada.
 */
export const aceiteDocumentosGuard: CanActivateFn = (_route, state): Observable<boolean | UrlTree> => {
  const router = inject(Router);
  return inject(DocumentosLegaisService).pendentes().pipe(
    map((pendentes) => (pendentes.length === 0 ? true : urlTelaDeAceite(router, state.url))),
    // Sem conseguir consultar (ex.: conta ainda sem cadastro), deixa a própria página tratar.
    catchError(() => of(true))
  );
};
