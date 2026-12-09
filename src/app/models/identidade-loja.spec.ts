import {
  LINKS_SOCIAIS,
  limitarPosicao,
  moverPosicao,
  objectPosition,
  sobraDoEnquadramento,
  TipoLinkSocial,
  validarImagemLoja,
  validarLinkSocial
} from './identidade-loja';

function definicao(tipo: TipoLinkSocial) {
  return LINKS_SOCIAIS.find(d => d.tipo === tipo)!;
}

describe('identidade-loja', () => {
  describe('validarLinkSocial', () => {
    it('aceita links https no domínio da rede e campo vazio', () => {
      expect(validarLinkSocial(definicao('INSTAGRAM'), 'https://www.instagram.com/taverna')).toBeNull();
      expect(validarLinkSocial(definicao('YOUTUBE'), 'https://youtu.be/abc')).toBeNull();
      expect(validarLinkSocial(definicao('X'), 'https://twitter.com/taverna')).toBeNull();
      expect(validarLinkSocial(definicao('DISCORD'), 'https://discord.com/invite/abc')).toBeNull();
      expect(validarLinkSocial(definicao('SITE'), 'https://meusite.com.br')).toBeNull();
      expect(validarLinkSocial(definicao('INSTAGRAM'), '   ')).toBeNull();
    });

    it('recusa link de outra rede, sem https, só @usuario ou sem perfil', () => {
      expect(validarLinkSocial(definicao('YOUTUBE'), 'https://instagram.com/taverna')).toContain('YouTube');
      expect(validarLinkSocial(definicao('INSTAGRAM'), 'http://instagram.com/taverna')).not.toBeNull();
      expect(validarLinkSocial(definicao('INSTAGRAM'), '@taverna')).not.toBeNull();
      expect(validarLinkSocial(definicao('INSTAGRAM'), 'https://instagram.com')).not.toBeNull();
      expect(validarLinkSocial(definicao('INSTAGRAM'), 'https://instagram.com.golpe.com/x')).not.toBeNull();
    });
  });

  describe('validarImagemLoja', () => {
    it('aceita JPG, PNG e WebP de até 5 MB', () => {
      expect(validarImagemLoja(new File(['x'], 'a.webp', { type: 'image/webp' }), 'logo')).toBeNull();
    });

    it('recusa PDF e arquivo acima de 5 MB', () => {
      expect(validarImagemLoja(new File(['x'], 'a.pdf', { type: 'application/pdf' }), 'logo'))
        .toBe('A logo deve ser uma imagem JPG, PNG ou WebP.');
      const grande = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'a.png', { type: 'image/png' });
      expect(validarImagemLoja(grande, 'banner')).toBe('O banner deve ter no máximo 5 MB.');
    });
  });
  describe('posicao da imagem', () => {
    it('monta o object-position e usa o centro sem posicao', () => {
      expect(objectPosition({ x: 30, y: 12.5 })).toBe('30% 12.5%');
      expect(objectPosition(null)).toBe('50% 50%');
    });

    it('calcula a sobra so no eixo que passa do quadro', () => {
      // foto 2000x2000 num banner 900x300: escala 0,45 -> 900x900, sobra 600 na vertical
      expect(sobraDoEnquadramento(2000, 2000, 900, 300)).toEqual({ x: 0, y: 600 });
      // foto 1600x400 (4:1) numa logo 112x112: escala 0,28 -> 448x112, sobra 336 na horizontal
      expect(sobraDoEnquadramento(1600, 400, 112, 112)).toEqual({ x: 336, y: 0 });
      expect(sobraDoEnquadramento(0, 400, 112, 112)).toEqual({ x: 0, y: 0 });
    });

    it('arrastar para baixo mostra mais do topo (porcentagem diminui)', () => {
      expect(moverPosicao(50, 150, 600)).toBe(25);
      expect(moverPosicao(50, -150, 600)).toBe(75);
    });

    it('nao passa de 0 a 100 e nao move eixo sem sobra', () => {
      expect(moverPosicao(50, 10000, 600)).toBe(0);
      expect(moverPosicao(50, -10000, 600)).toBe(100);
      expect(moverPosicao(40, 200, 0)).toBe(40);
    });

    it('limita e arredonda para duas casas', () => {
      expect(limitarPosicao(33.33333)).toBe(33.33);
      expect(limitarPosicao(-3)).toBe(0);
      expect(limitarPosicao(140)).toBe(100);
    });
  });
});
