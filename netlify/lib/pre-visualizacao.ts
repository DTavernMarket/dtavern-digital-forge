/**
 * Monta as tags Open Graph da pagina da loja (F1.2). Sem dependencias: roda na edge function do
 * Netlify (Deno) e nos testes do Angular (Karma).
 */

/** So o que a pre-visualizacao usa de GET /client/lojas/{dominio}; a API omite campos nulos. */
export interface LojaPreVisualizacao {
  dominio: string;
  nome: string;
  descricao?: string | null;
  urlLogo?: string | null;
  urlBanner?: string | null;
}

export const DESCRICAO_MAXIMA = 200;

/** Tudo aqui foi escrito pelo artesao: sem escapar, o nome da loja poderia injetar HTML na pagina. */
export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Descricao em uma linha, cortada no fim de uma palavra. */
export function resumir(descricao: string | null | undefined, nomeLoja: string): string {
  const texto = (descricao ?? '').replace(/\s+/g, ' ').trim();
  if (!texto) {
    return `Conheça a loja ${nomeLoja} no DTavern, o marketplace de RPG de mesa.`;
  }
  if (texto.length <= DESCRICAO_MAXIMA) {
    return texto;
  }
  const corte = texto.slice(0, DESCRICAO_MAXIMA - 1);
  const espaco = corte.lastIndexOf(' ');
  return `${(espaco > DESCRICAO_MAXIMA / 2 ? corte.slice(0, espaco) : corte).trimEnd()}…`;
}

/**
 * Imagem do cartao: banner, senao logo, senao a arte do site. A imagem do artesao (ate 5 MB, talvez
 * WebP) passa pelo Image CDN do Netlify e sai JPG reduzido, porque o WhatsApp ignora imagens pesadas.
 */
export function imagemDoCartao(loja: LojaPreVisualizacao, site: string): { url: string; larga: boolean } {
  const reduzida = (url: string, largura: number) =>
    `${site}/.netlify/images?url=${encodeURIComponent(url)}&w=${largura}&fm=jpg&q=80`;
  if (loja.urlBanner) {
    return { url: reduzida(loja.urlBanner, 1200), larga: true };
  }
  if (loja.urlLogo) {
    return { url: reduzida(loja.urlLogo, 600), larga: false };
  }
  return { url: `${site}/images/tavern-hero.jpg`, larga: true };
}

/** Troca o <title> do index.html e acrescenta as tags da loja antes de </head>. */
export function inserirPreVisualizacao(html: string, loja: LojaPreVisualizacao, site: string): string {
  const titulo = escaparHtml(`${loja.nome} | DTavern`);
  const nome = escaparHtml(loja.nome);
  const descricao = escaparHtml(resumir(loja.descricao, loja.nome));
  const endereco = escaparHtml(`${site}/artesao/${encodeURIComponent(loja.dominio)}`);
  const imagem = imagemDoCartao(loja, site);
  const tags = [
    `<meta name="description" content="${descricao}">`,
    `<link rel="canonical" href="${endereco}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="DTavern">`,
    `<meta property="og:locale" content="pt_BR">`,
    `<meta property="og:title" content="${nome}">`,
    `<meta property="og:description" content="${descricao}">`,
    `<meta property="og:url" content="${endereco}">`,
    `<meta property="og:image" content="${escaparHtml(imagem.url)}">`,
    `<meta name="twitter:card" content="${imagem.larga ? 'summary_large_image' : 'summary'}">`,
  ].join('\n  ');

  // Substituicao por funcao: numa string, "$&" no nome da loja seria interpretado pelo replace.
  return html
    .replace(/<title>[^<]*<\/title>/i, () => `<title>${titulo}</title>`)
    .replace(/<\/head>/i, () => `  ${tags}\n</head>`);
}
