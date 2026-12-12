import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ROTA_ACEITE_DOCUMENTOS, urlTelaDeAceite } from './aceite-documentos.guard';

/**
 * Marca uma consulta discreta, feita em tela publica: um ACEITE_PENDENTE nela e so um erro, sem
 * tirar a pessoa da pagina que ela esta vendo.
 */
export const SEM_TELA_DE_ACEITE = new HttpContextToken<boolean>(() => false);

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
        !req.context.get(SEM_TELA_DE_ACEITE) &&
        erro.error?.codigoErro === 'ACEITE_PENDENTE' &&
        !router.url.startsWith(ROTA_ACEITE_DOCUMENTOS)
      ) {
        // Durante uma navegação, router.url ainda é a página anterior: usa o destino dela.
        const destino = router.getCurrentNavigation()?.finalUrl;
        router.navigateByUrl(urlTelaDeAceite(router, destino ? router.serializeUrl(destino) : router.url));
      }
      return throwError(() => erro);
    })
  );
};
