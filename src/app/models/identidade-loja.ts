// Regras da identidade da loja (F1.1): logo, banner e links sociais.
// O backend valida tudo de novo; aqui as regras so adiantam o aviso para quem preenche.

export type TipoImagemLoja = 'logo' | 'banner';

export const IMAGEM_LOJA_TAMANHO_MAXIMO = 5 * 1024 * 1024;
export const IMAGEM_LOJA_TIPOS_ACEITOS = 'image/jpeg,image/png,image/webp';

/** Mensagem de erro, ou null se o arquivo pode ser enviado. */
export function validarImagemLoja(arquivo: File, tipo: TipoImagemLoja): string | null {
  const rotulo = tipo === 'logo' ? 'A logo' : 'O banner';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
    return `${rotulo} deve ser uma imagem JPG, PNG ou WebP.`;
  }
  if (arquivo.size > IMAGEM_LOJA_TAMANHO_MAXIMO) {
    return `${rotulo} deve ter no máximo 5 MB.`;
  }
  return null;
}

/**
 * Ponto de foco da logo ou do banner no enquadramento, em % (0 a 100; 50/50 e o centro).
 * Aplicado com object-fit: cover + object-position: x% y%. A imagem original nao e recortada.
 */
export interface PosicaoImagem {
  x: number;
  y: number;
}

export const POSICAO_CENTRO: PosicaoImagem = { x: 50, y: 50 };

/** Valor de CSS object-position para a posicao (sem posicao = centro). */
export function objectPosition(posicao?: PosicaoImagem | null): string {
  const p = posicao ?? POSICAO_CENTRO;
  return `${p.x}% ${p.y}%`;
}

/**
 * Quanto a imagem passa do quadro em cada eixo, em px, com object-fit: cover.
 * So o eixo com sobra pode ser reposicionado; o outro fica 0.
 */
export function sobraDoEnquadramento(
  larguraImagem: number, alturaImagem: number, larguraQuadro: number, alturaQuadro: number
): { x: number; y: number } {
  if (!larguraImagem || !alturaImagem || !larguraQuadro || !alturaQuadro) {
    return { x: 0, y: 0 };
  }
  const escala = Math.max(larguraQuadro / larguraImagem, alturaQuadro / alturaImagem);
  const sobra = (valor: number) => Math.max(0, Math.round(valor * 100) / 100);
  return {
    x: sobra(larguraImagem * escala - larguraQuadro),
    y: sobra(alturaImagem * escala - alturaQuadro),
  };
}

/** Abaixo disso a imagem ja cabe no quadro: mover alguns pixels nao faz diferenca. */
export const SOBRA_MINIMA_PX = 4;

/**
 * Nova posicao (%) de um eixo depois de arrastar a imagem `deslocamentoPx` pixels.
 * Arrastar para baixo/direita mostra mais do topo/esquerda, entao a porcentagem diminui.
 * Eixo sem sobra nao se move. O resultado fica entre 0 e 100, com duas casas.
 */
export function moverPosicao(inicial: number, deslocamentoPx: number, sobraPx: number): number {
  if (sobraPx < SOBRA_MINIMA_PX) {
    return inicial;
  }
  return limitarPosicao(inicial - (deslocamentoPx / sobraPx) * 100);
}

export function limitarPosicao(valor: number): number {
  return Math.round(Math.min(100, Math.max(0, valor)) * 100) / 100;
}

export type TipoLinkSocial = 'INSTAGRAM' | 'YOUTUBE' | 'TIKTOK' | 'X' | 'DISCORD' | 'SITE' | 'PORTFOLIO';

export interface LinkSocial {
  tipo: TipoLinkSocial;
  url: string;
}

export interface DefinicaoLinkSocial {
  tipo: TipoLinkSocial;
  rotulo: string;
  exemplo: string;
  /** Dominios aceitos; vazio = qualquer dominio. */
  dominios: string[];
}

export const LINKS_SOCIAIS: DefinicaoLinkSocial[] = [
  { tipo: 'INSTAGRAM', rotulo: 'Instagram', exemplo: 'https://instagram.com/sualoja', dominios: ['instagram.com'] },
  { tipo: 'YOUTUBE', rotulo: 'YouTube', exemplo: 'https://youtube.com/@sualoja', dominios: ['youtube.com', 'youtu.be'] },
  { tipo: 'TIKTOK', rotulo: 'TikTok', exemplo: 'https://tiktok.com/@sualoja', dominios: ['tiktok.com'] },
  { tipo: 'X', rotulo: 'X/Twitter', exemplo: 'https://x.com/sualoja', dominios: ['x.com', 'twitter.com'] },
  { tipo: 'DISCORD', rotulo: 'Discord', exemplo: 'https://discord.gg/convite', dominios: ['discord.gg', 'discord.com'] },
  { tipo: 'SITE', rotulo: 'Site pessoal', exemplo: 'https://seusite.com.br', dominios: [] },
  { tipo: 'PORTFOLIO', rotulo: 'Portfólio', exemplo: 'https://artstation.com/voce', dominios: [] },
];

/** Mensagem de erro, ou null se a URL vale para a rede (vazia = sem link). Espelha TipoLinkSocial.java. */
export function validarLinkSocial(definicao: DefinicaoLinkSocial, valor: string): string | null {
  const url = (valor ?? '').trim();
  if (!url) {
    return null;
  }
  const erro = `O link do ${definicao.rotulo} deve ser uma URL completa começando com https://`
    + (definicao.dominios.length ? ` em ${definicao.dominios.join(' ou ')}.` : '.');
  if (url.length > 500 || /\s/.test(url)) {
    return erro;
  }
  let endereco: URL;
  try {
    endereco = new URL(url);
  } catch {
    return erro;
  }
  if (endereco.protocol !== 'https:' || endereco.username || !endereco.hostname.includes('.')) {
    return erro;
  }
  if (!definicao.dominios.length) {
    return null;
  }
  const host = endereco.hostname.toLowerCase();
  const dominioAceito = definicao.dominios.some(d => host === d || host.endsWith('.' + d));
  const caminho = endereco.pathname.replace(/\/+$/, '');
  return dominioAceito && caminho ? null : erro;
}
