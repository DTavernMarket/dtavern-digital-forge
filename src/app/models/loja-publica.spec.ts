import { lerPagina, linksOrdenados, normalizarVitrine, urlPublicaLoja } from './loja-publica';

describe('loja publica', () => {
  it('le ?pagina= a partir de 1 e ignora valores invalidos', () => {
    expect(lerPagina('1')).toBe(0);
    expect(lerPagina('3')).toBe(2);
    for (const invalido of [null, '', '0', '-2', 'abc', '1.5', '999999999']) {
      expect(lerPagina(invalido)).toBe(0);
    }
  });

  it('monta a URL absoluta da loja', () => {
    expect(urlPublicaLoja('taverna-do-jose')).toBe(`${window.location.origin}/artesao/taverna-do-jose`);
  });

  it('ordena os links pela ordem das redes e descarta o que nao for https', () => {
    const links = linksOrdenados({
      links: [
        { tipo: 'SITE', url: 'https://site.com' },
        { tipo: 'DISCORD', url: 'javascript:alert(1)' },
        { tipo: 'INSTAGRAM', url: 'https://instagram.com/x' },
      ],
    });
    expect(links.map(l => l.rotulo)).toEqual(['Instagram', 'Site pessoal']);
  });

  it('preenche os campos que a API omite', () => {
    const pagina = normalizarVitrine({ content: [{ id: 1, nome: 'Mapa' }], page: 0, size: 12, totalElements: 1, totalPages: 1 });
    expect(pagina.content[0]).toEqual(jasmine.objectContaining({
      nome: 'Mapa', preco: null, urlCapa: null, sistemasCompativeis: [], ajusteCapa: 'INTEIRA', posicaoCapa: { x: 50, y: 50 },
    }));
  });
});
