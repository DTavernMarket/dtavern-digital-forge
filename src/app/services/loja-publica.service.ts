import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, filter, map, Observable, of, switchMap, take } from 'rxjs';
import { environment } from '../../environment/environment';
import { SEM_TELA_DE_ACEITE } from '../config/aceite-pendente.interceptor';
import { LojaResponse } from '../models/artesao.model';
import { MeResponseLoja } from '../models/auth.model';
import { normalizarVitrine, PaginaCatalogo, PRODUTOS_POR_PAGINA } from '../models/loja-publica';
import { AuthService } from './auth.service';

/** Pagina publica da loja (F1.2): funciona sem login. */
@Injectable({ providedIn: 'root' })
export class LojaPublicaService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private readonly API = environment.apiBaseUrl;

  /** Identidade da loja; 404 se ela nao existir ou estiver inativa. */
  buscar(endereco: string): Observable<LojaResponse> {
    return this.http.get<LojaResponse>(`${this.API}/client/lojas/${encodeURIComponent(endereco)}`);
  }

  /** Produtos publicados, mais recentes primeiro. `pagina` comeca em 0. */
  listarProdutos(endereco: string, pagina: number): Observable<PaginaCatalogo> {
    return this.http
      .get<PaginaCatalogo>(`${this.API}/client/lojas/${encodeURIComponent(endereco)}/produtos`, {
        params: { page: pagina, size: PRODUTOS_POR_PAGINA },
      })
      .pipe(map(normalizarVitrine));
  }

  /**
   * Loja da conta logada, ou null (visitante, conta sem loja ou falha). Consulta discreta, para
   * telas abertas a qualquer um: nao leva para a tela de aceite de documentos.
   */
  minhaLojaOuNull(): Observable<MeResponseLoja | null> {
    return this.auth.initialized$.pipe(
      filter(pronto => pronto),
      take(1),
      switchMap(() => this.auth.getCurrentUser()
        ? this.http.get<MeResponseLoja>(`${this.API}/lojas/me`, {
            context: new HttpContext().set(SEM_TELA_DE_ACEITE, true),
          })
        : of(null)),
      catchError(() => of(null))
    );
  }
}
