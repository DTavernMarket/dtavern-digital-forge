import { environment } from '../../environment/environment';
import { LojaResponse } from './artesao.model';
import { LINKS_SOCIAIS, LinkSocial, POSICAO_CENTRO, PosicaoImagem } from './identidade-loja';
import { PagedResult } from './produto.model';
import { AjusteCapa } from './produto-gestao';

/**
 * Pagina publica da loja (F1.2): endereco /artesao/{endereco} e catalogo de publicados.
 * Espelha `ProdutoVitrineResponse` do backend (dtavern-server).
 */

/** Card do produto no catalogo publico. So campos publicos. */
export interface ProdutoVitrine {
  id: number;
  slug: string;
  nome: string;
  preco: number | null;
  nomeCategoria: string | null;
  sistemasCompativeis: string[];
  urlCapa: string | null;
  posicaoCapa: PosicaoImagem;
  ajusteCapa: AjusteCapa;
}

/** O que a API manda de fato num `PagedResult` (first, last e numberOfElements sao do contrato antigo). */
export type PaginaCatalogo<T = ProdutoVitrine> =
  Pick<PagedResult<T>, 'content' | 'totalElements' | 'totalPages' | 'page' | 'size'>;

/** Quantos cards cabem numa pagina do catalogo (divide certo em 2, 3 e 4 colunas). */
export const PRODUTOS_POR_PAGINA = 12;

/** A API omite os campos nulos no JSON: preenche os ausentes. */
export function normalizarVitrine(pagina: PaginaCatalogo<Partial<ProdutoVitrine> & { id: number }>): PaginaCatalogo {
  return {
    ...pagina,
    content: (pagina.content ?? []).map(bruto => ({
      id: bruto.id,
      slug: bruto.slug ?? '',
      nome: bruto.nome ?? '',
      preco: bruto.preco ?? null,
      nomeCategoria: bruto.nomeCategoria ?? null,
      sistemasCompativeis: bruto.sistemasCompativeis ?? [],
      urlCapa: bruto.urlCapa ?? null,
      posicaoCapa: bruto.posicaoCapa ?? POSICAO_CENTRO,
      ajusteCapa: bruto.ajusteCapa ?? 'INTEIRA',
    })),
  };
}

/** URL absoluta da loja para divulgar. Em producao e sempre o dominio oficial. */
export function urlPublicaLoja(endereco: string): string {
  const site = environment.siteUrl || window.location.origin;
  return `${site}/artesao/${encodeURIComponent(endereco)}`;
}

/** URL absoluta da pagina do produto (a pagina publica chega na F1.5). */
export function urlPublicaProduto(endereco: string, slug: string): string {
  return `${urlPublicaLoja(endereco)}/produto/${encodeURIComponent(slug)}`;
}

/** Links da loja na ordem das redes em LINKS_SOCIAIS, so com URL https. */
export function linksOrdenados(loja: Pick<LojaResponse, 'links'>): (LinkSocial & { rotulo: string })[] {
  return LINKS_SOCIAIS.flatMap(definicao => {
    const link = (loja.links ?? []).find(l => l.tipo === definicao.tipo);
    return link?.url?.startsWith('https://') ? [{ ...link, rotulo: definicao.rotulo }] : [];
  });
}

/** Le o ?pagina= da URL (comeca em 1) e devolve o indice da API (comeca em 0). */
export function lerPagina(valor: string | null): number {
  return valor && /^[1-9]\d{0,4}$/.test(valor) ? Number(valor) - 1 : 0;
}
