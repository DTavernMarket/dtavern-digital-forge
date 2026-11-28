import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ROTA_ACEITE_DOCUMENTOS, urlTelaDeAceite } from './aceite-documentos.guard';

/**
 * Se o backend responder 403 ACEITE_PENDENTE (versão vigente dos documentos legais não
 * aceita), leva para a tela de aceite e depois volta para a página atual.
 */
export const aceitePendenteInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  return next(req).pipe(
    catchError((erro: unknown) => {
      if (
        erro instanceof HttpErrorResponse &&
        erro.status === 403 &&
        erro.error?.codigoErro === 'ACEITE_PENDENTE' &&
        !router.url.startsWith(ROTA_ACEITE_DOCUMENTOS)
      ) {
        router.navigateByUrl(urlTelaDeAceite(router, router.url));
      }
      return throwError(() => erro);
    })
  );
};
