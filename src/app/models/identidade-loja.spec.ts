import { LINKS_SOCIAIS, TipoLinkSocial, validarImagemLoja, validarLinkSocial } from './identidade-loja';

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
});
