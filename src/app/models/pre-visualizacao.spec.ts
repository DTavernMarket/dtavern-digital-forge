import {
  DESCRICAO_MAXIMA,
  imagemDoCartao,
  inserirPreVisualizacao,
  resumir
} from '../../../netlify/lib/pre-visualizacao';

const SITE = 'https://dtavern.com.br';
const HTML = '<!doctype html><html><head><title>Dtavern</title></head><body><app-root></app-root></body></html>';

function lerHead(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const meta = (nome: string) =>
    doc.querySelector(`meta[property="${nome}"], meta[name="${nome}"]`)?.getAttribute('content');
  return { doc, meta };
}

describe('pre-visualizacao do link da loja', () => {
  it('preenche titulo, descricao, endereco e imagem da loja', () => {
    const { doc, meta } = lerHead(inserirPreVisualizacao(HTML, {
      dominio: 'taverna-do-jose',
      nome: 'Taverna do José',
      descricao: 'Mapas e tokens\n para suas campanhas.',
      urlBanner: 'https://cdn.exemplo/lojas/6/banner.webp',
      urlLogo: 'https://cdn.exemplo/lojas/6/logo.png',
    }, SITE));

    expect(doc.title).toBe('Taverna do José | DTavern');
    expect(meta('og:title')).toBe('Taverna do José');
    expect(meta('og:description')).toBe('Mapas e tokens para suas campanhas.');
    expect(meta('og:url')).toBe('https://dtavern.com.br/artesao/taverna-do-jose');
    expect(meta('og:image')).toBe(
      'https://dtavern.com.br/.netlify/images?url=https%3A%2F%2Fcdn.exemplo%2Flojas%2F6%2Fbanner.webp&w=1200&fm=jpg&q=80');
    expect(meta('twitter:card')).toBe('summary_large_image');
    expect(doc.querySelector('app-root')).not.toBeNull();
  });

  it('nao deixa o texto do artesao virar HTML', () => {
    const nome = `"><script>alert(1)</script> $& '`;
    const { doc, meta } = lerHead(inserirPreVisualizacao(HTML, { dominio: 'x', nome, descricao: '</head><b>' }, SITE));

    expect(doc.querySelector('script')).toBeNull();
    expect(doc.querySelector('b')).toBeNull();
    expect(meta('og:title')).toBe(nome);
    expect(doc.title).toContain('$&');
  });

  it('sem banner usa a logo em cartao pequeno; sem nenhuma, a arte do site', () => {
    const loja = { dominio: 'x', nome: 'X' };
    const comLogo = imagemDoCartao({ ...loja, urlLogo: 'https://cdn/l.png' }, SITE);
    expect(comLogo.larga).toBeFalse();
    expect(comLogo.url).toContain('w=600');
    expect(imagemDoCartao(loja, SITE).url).toBe('https://dtavern.com.br/images/tavern-hero.jpg');
  });

  it('corta a descricao longa no fim de uma palavra e tem texto para a vazia', () => {
    const resumo = resumir('palavra '.repeat(60), 'X');
    expect(resumo.length).toBeLessThanOrEqual(DESCRICAO_MAXIMA);
    expect(resumo).toMatch(/palavra…$/);
    expect(resumir(null, 'Taverna')).toContain('Taverna');
  });
});
