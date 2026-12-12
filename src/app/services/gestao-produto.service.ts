import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { concat, defer, map, Observable, of, switchMap } from 'rxjs';
import { environment } from '../../environment/environment';
import { PosicaoImagem } from '../models/identidade-loja';
import {
  AjusteCapa,
  DeclaracaoMarcada,
  DownloadArquivo,
  EnvioArquivo,
  EtapaEnvioArquivo,
  normalizarProduto,
  ProdutoGestao,
  ProdutoRascunho,
  RegrasCadastroProduto
} from '../models/produto-gestao';

/**
 * Gestao de produto pelo dono da loja: cadastro e edicao (F1.3), publicar, despublicar e excluir
 * (F1.4). O token vai pelo authInterceptor.
 *
 * O arquivo do produto (ate 500 MB) vai do navegador direto para o bucket privado, por uma
 * URL pre-assinada, e a API so confere e liga o objeto ao produto depois.
 */
@Injectable({ providedIn: 'root' })
export class GestaoProdutoService {
  private http = inject(HttpClient);
  private readonly API = `${environment.apiBaseUrl}/produtos`;

  regras(): Observable<RegrasCadastroProduto> {
    return this.http.get<RegrasCadastroProduto>(`${this.API}/regras-cadastro`);
  }

  /** Todos os produtos da loja (rascunhos inclusive), mais recentes primeiro. */
  listarDaLoja(dominio: string): Observable<ProdutoGestao[]> {
    return this.http.get<ProdutoGestao[]>(`${environment.apiBaseUrl}/lojas/${encodeURIComponent(dominio)}/todos-produtos`)
      .pipe(map(lista => lista.map(normalizarProduto)));
  }

  buscar(id: number): Observable<ProdutoGestao> {
    return this.http.get<ProdutoGestao>(`${this.API}/${id}/completo`).pipe(map(normalizarProduto));
  }

  criar(dados: ProdutoRascunho): Observable<ProdutoGestao> {
    return this.http.post<ProdutoGestao>(this.API, dados).pipe(map(normalizarProduto));
  }

  /** Num produto publicado, mudar titulo ou descricao exige a declaracao. */
  salvar(id: number, dados: ProdutoRascunho, declaracao?: DeclaracaoMarcada): Observable<ProdutoGestao> {
    return this.http.put<ProdutoGestao>(`${this.API}/${id}`, { ...dados, declaracao }).pipe(map(normalizarProduto));
  }

  publicar(id: number, declaracao: DeclaracaoMarcada): Observable<ProdutoGestao> {
    return this.http.post<ProdutoGestao>(`${this.API}/${id}/publicar`, { declaracao }).pipe(map(normalizarProduto));
  }

  despublicar(id: number): Observable<ProdutoGestao> {
    return this.http.post<ProdutoGestao>(`${this.API}/${id}/despublicar`, null).pipe(map(normalizarProduto));
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API}/${id}`);
  }

  enviarCapa(id: number, arquivo: File): Observable<ProdutoGestao> {
    const form = new FormData();
    form.append('arquivo', arquivo, arquivo.name);
    return this.http.post<ProdutoGestao>(`${this.API}/${id}/capa`, form).pipe(map(normalizarProduto));
  }

  /** Capa inteira (sem corte) ou preenchendo o quadro. */
  ajustarCapa(id: number, ajuste: AjusteCapa): Observable<ProdutoGestao> {
    return this.http.patch<ProdutoGestao>(`${this.API}/${id}/capa/ajuste`, { ajuste }).pipe(map(normalizarProduto));
  }

  /** Ponto de foco da capa no enquadramento ({x, y} de 0 a 100). */
  reposicionarCapa(id: number, posicao: PosicaoImagem): Observable<ProdutoGestao> {
    return this.http.patch<ProdutoGestao>(`${this.API}/${id}/capa/posicao`, posicao).pipe(map(normalizarProduto));
  }

  removerCapa(id: number): Observable<ProdutoGestao> {
    return this.http.delete<ProdutoGestao>(`${this.API}/${id}/capa`).pipe(map(normalizarProduto));
  }

  removerArquivo(id: number): Observable<ProdutoGestao> {
    return this.http.delete<ProdutoGestao>(`${this.API}/${id}/arquivo`).pipe(map(normalizarProduto));
  }

  urlDownloadArquivo(id: number): Observable<DownloadArquivo> {
    return this.http.get<DownloadArquivo>(`${this.API}/${id}/arquivo/download`);
  }

  /**
   * Envia o arquivo do produto em tres passos: pede a URL de envio, faz o PUT direto no
   * bucket (com progresso) e pede a API para conferir e ligar o arquivo ao produto. Num produto
   * publicado, trocar o arquivo exige a declaracao.
   */
  enviarArquivo(id: number, arquivo: File, declaracao?: DeclaracaoMarcada): Observable<EtapaEnvioArquivo> {
    return this.http
      .post<EnvioArquivo>(`${this.API}/${id}/arquivo/envio`, {
        nomeArquivo: arquivo.name,
        tamanhoBytes: arquivo.size,
      })
      .pipe(
        switchMap(envio =>
          concat(
            enviarParaBucket(envio, arquivo),
            of<EtapaEnvioArquivo>({ tipo: 'conferindo' }),
            this.http
              .post<ProdutoGestao>(`${this.API}/${id}/arquivo/confirmar`, {
                chave: envio.chave,
                nomeArquivo: arquivo.name,
                declaracao,
              })
              .pipe(map(produto => ({ tipo: 'concluido', produto: normalizarProduto(produto) }) as EtapaEnvioArquivo))
          )
        )
      );
  }
}

/** Erro do PUT direto no bucket (fora da API: nao tem codigoErro). */
export class FalhaEnvioBucket extends Error {
  constructor(readonly status: number) {
    super(status === 0
      ? 'A conexão caiu durante o envio. Tente de novo.'
      : 'O armazenamento recusou o envio. Tente de novo.');
  }
}

/**
 * PUT do arquivo na URL pre-assinada, por XMLHttpRequest: o HttpClient (com withFetch)
 * nao informa o progresso do upload, e assim o pedido tambem nao passa pelo interceptor.
 */
function enviarParaBucket(envio: EnvioArquivo, arquivo: File): Observable<EtapaEnvioArquivo> {
  return defer(() => new Observable<EtapaEnvioArquivo>(assinante => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', envio.urlEnvio);
    xhr.setRequestHeader('Content-Type', envio.contentType);
    xhr.upload.onprogress = evento => {
      if (evento.lengthComputable) {
        assinante.next({ tipo: 'progresso', percentual: Math.floor((evento.loaded / evento.total) * 100) });
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        assinante.next({ tipo: 'progresso', percentual: 100 });
        assinante.complete();
      } else {
        assinante.error(new FalhaEnvioBucket(xhr.status));
      }
    };
    xhr.onerror = () => assinante.error(new FalhaEnvioBucket(0));
    xhr.onabort = () => assinante.error(new FalhaEnvioBucket(0));
    assinante.next({ tipo: 'progresso', percentual: 0 });
    xhr.send(arquivo);
    return () => {
      if (xhr.readyState !== XMLHttpRequest.DONE) {
        xhr.abort();
      }
    };
  }));
}
