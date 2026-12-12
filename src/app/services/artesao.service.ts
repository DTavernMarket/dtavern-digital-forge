import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, firstValueFrom, take } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { PagedResult } from '../models/produto.model';
import { AuthService } from './auth.service';
import { MeResponseLoja } from '../models/auth.model';
import { LinkSocial, PosicaoImagem, TipoImagemLoja } from '../models/identidade-loja';
import { environment } from '../../environment/environment';
import { marcarIntencaoCriarLoja } from '../models/intencao-criar-loja';
import { StatusPagamento, Venda } from '../models/venda.model';

@Injectable({
  providedIn: 'root'
})
export class ArtesaoService {
  private authService = inject(AuthService);
  private http = inject(HttpClient);
  private router = inject(Router);
  private readonly API_BASE = environment.apiBaseUrl;

  criarLojaDaConta(loja: { nome: string; dominio: string; descricao: string | null }): Observable<MeResponseLoja> {
    return this.authService.getCurrentToken().pipe(
      switchMap(token => this.http.post<MeResponseLoja>(`${this.API_BASE}/lojas`, loja, {
        headers: { Authorization: `Bearer ${token}` }
      }))
    );
  }

  consultarDominio(dominio: string): Observable<{ disponivel: boolean }> {
    return this.authService.getCurrentToken().pipe(
      switchMap(token => this.http.get<{ disponivel: boolean }>(`${this.API_BASE}/lojas/dominio/disponivel`, {
        headers: { Authorization: `Bearer ${token}` },
        params: new HttpParams().set('dominio', dominio)
      }))
    );
  }

  abrirFluxoCriarLoja() {
    if (!this.authService.getCurrentUser()) {
      marcarIntencaoCriarLoja();
      this.router.navigate(['/cadastro'], { queryParams: { cadastro: 'artesao' } });
      return;
    }
    this.getMeLoja().pipe(take(1)).subscribe({
      next: () => this.router.navigate(['/conta/loja']),
      error: () => this.router.navigate(['/criar-loja'])
    });
  }

  getMeLoja(): Observable<MeResponseLoja> {
    return this.authService.getCurrentToken().pipe(
      switchMap(token => {
        return this.http.get<MeResponseLoja>(`${this.API_BASE}/lojas/me`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
      })
    );
  }

  deletarLoja(): Observable<void> {
    return this.authService.getCurrentToken().pipe(
      switchMap(token => {
        return this.http.delete<void>(`${this.API_BASE}/lojas/deletar-loja`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
      })
    );
  }

  /** Atualiza nome, endereço e descrição da loja da conta. */
  atualizarDadosLoja(loja: { nome: string; dominio: string; descricao: string | null }): Observable<MeResponseLoja> {
    return this.authService.getCurrentToken().pipe(
      switchMap(token => this.http.patch<MeResponseLoja>(`${this.API_BASE}/lojas/editar-loja`, loja, {
        headers: { Authorization: `Bearer ${token}` }
      }))
    );
  }

  /** Envia ou troca a logo ou o banner da loja da conta (multipart, campo "arquivo"). */
  enviarImagemLoja(tipo: TipoImagemLoja, arquivo: File): Observable<MeResponseLoja> {
    const form = new FormData();
    form.append('arquivo', arquivo, arquivo.name);
    return this.authService.getCurrentToken().pipe(
      switchMap(token => this.http.put<MeResponseLoja>(`${this.API_BASE}/lojas/me/${tipo}`, form, {
        headers: { Authorization: `Bearer ${token}` }
      }))
    );
  }

  removerImagemLoja(tipo: TipoImagemLoja): Observable<MeResponseLoja> {
    return this.authService.getCurrentToken().pipe(
      switchMap(token => this.http.delete<MeResponseLoja>(`${this.API_BASE}/lojas/me/${tipo}`, {
        headers: { Authorization: `Bearer ${token}` }
      }))
    );
  }

  /** Ajusta o ponto de foco da logo ou do banner (x e y de 0 a 100). */
  reposicionarImagemLoja(tipo: TipoImagemLoja, posicao: PosicaoImagem): Observable<MeResponseLoja> {
    return this.authService.getCurrentToken().pipe(
      switchMap(token => this.http.patch<MeResponseLoja>(`${this.API_BASE}/lojas/me/${tipo}/posicao`, posicao, {
        headers: { Authorization: `Bearer ${token}` }
      }))
    );
  }

  /** Substitui todos os links sociais da loja da conta. */
  atualizarLinksLoja(links: LinkSocial[]): Observable<MeResponseLoja> {
    return this.authService.getCurrentToken().pipe(
      switchMap(token => this.http.put<MeResponseLoja>(`${this.API_BASE}/lojas/me/links`, { links }, {
        headers: { Authorization: `Bearer ${token}` }
      }))
    );
  }

  listarVendasDaLoja(
    page: number = 0,
    size: number = 10,
    termoBusca?: string,
    statusPagamento?: StatusPagamento | ''
  ): Observable<PagedResult<Venda>> {
    let params = new HttpParams().set('page', page.toString()).set('size', size.toString());

    if (termoBusca && termoBusca.trim()) {
      params = params.set('filtroGeral', termoBusca.trim());
    }

    if (statusPagamento) {
      params = params.set('statusPagamento', statusPagamento);
    }

    return this.authService.getCurrentToken().pipe(
      switchMap(token => {
        return this.http.get<PagedResult<Venda>>(`${this.API_BASE}/lojas/vendas`, {
          params,
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
      })
    );
  }
}
