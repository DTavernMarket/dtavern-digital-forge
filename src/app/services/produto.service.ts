import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, switchMap } from 'rxjs';
import { PagedResult, Produto } from '../models/produto.model';
import { AuthService } from './auth.service';
import { PagamentoPixResponse } from '../models/pagamento.model';
import { environment } from '../../environment/environment';

@Injectable({
  providedIn: 'root',
})
export class ProdutoService {
  private authService = inject(AuthService);
  private http = inject(HttpClient);
  private readonly API_BASE = environment.apiBaseUrl;

  comprarProduto(idProduto: string): Observable<PagamentoPixResponse> {
    return this.authService.getCurrentToken().pipe(
      switchMap(token => {
        return this.http.post<PagamentoPixResponse>(
          `${this.API_BASE}/produtos/${idProduto}/comprar`,
          {},
          {
            headers: {
              'Authorization': `Bearer ${token}`
            },
            responseType: 'json'
          }
        ).pipe(
          catchError((error) => {
            console.error('Erro ao comprar produto:', error);
            throw error;
          })
        );
      })
    );
  }

  buscarProdutos(
    termoBusca?: string,
    page: number = 0,
    size: number = 10
  ): Observable<PagedResult<Produto>> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());

    if (termoBusca && termoBusca.trim()) {
      params = params.set('filtroGeral', termoBusca.trim());
    }

    return this.http.get<PagedResult<Produto>>(`${this.API_BASE}/produtos`, {
      params,
    });
  }

  /**
   * Busca um produto pelo nome normalizado (slug)
   * @param nomeProdutoNormalizado Nome normalizado do produto
   */
  buscarProdutoPorNomeNormalizado(nomeProdutoNormalizado: string): Observable<Produto> {
    return this.http.get<Produto>(
      `${this.API_BASE}/client/produtos/${nomeProdutoNormalizado}`
    );
  }

  /**
   * Faz download do arquivo de conteúdo do produto (apenas para cliente)
   * @param idProduto ID ou nome normalizado do produto
   */
  downloadMidiaConteudoProdutoCliente(idProduto: string): Observable<Blob> {
    return this.http.get(
      `${this.API_BASE}/produtos/${idProduto}/download-cliente`,
      {
        responseType: 'blob'
      }
    );
  }
}
