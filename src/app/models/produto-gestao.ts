import { POSICAO_CENTRO, PosicaoImagem } from './identidade-loja';

/**
 * Produto como o dono da loja ve ao cadastrar e editar (F1.3).
 * Espelha `ProdutoGestaoResponse` e os DTOs de envio do backend (dtavern-server).
 */

export type StatusProduto = 'RASCUNHO' | 'PUBLICADO' | 'DESATIVADO';

export type PendenciaPublicacao =
  | 'DESCRICAO'
  | 'CATEGORIA'
  | 'SISTEMA_COMPATIVEL'
  | 'PRECO'
  | 'CAPA'
  | 'ARQUIVO';

export interface MidiaProdutoGestao {
  idMidia: string;
  nomeArquivo: string;
  /** Capa: URL publica no CDN. Arquivo do produto: sempre null (bucket privado). */
  url: string | null;
  mimeType: string;
  tamanhoBytes: number;
}

/** Como a capa ocupa o quadro de exibicao. */
export type AjusteCapa = 'INTEIRA' | 'PREENCHER';

export interface ProdutoGestao {
  id: number;
  nome: string;
  slug: string;
  descricao: string | null;
  codigoCategoria: string | null;
  nomeCategoria: string | null;
  sistemasCompativeis: string[];
  preco: number | null;
  status: StatusProduto;
  /** Depois da primeira publicacao o endereco nao muda mais. */
  slugFixo: boolean;
  dataCriacao: string;
  nomeLoja: string;
  dominioLoja: string;
  capa: MidiaProdutoGestao | null;
  /** Ponto de foco da capa no enquadramento (object-position), em % de 0 a 100. */
  posicaoCapa: PosicaoImagem;
  /** INTEIRA: capa completa, sem corte (contain). PREENCHER: cobre o quadro (cover + posicaoCapa). */
  ajusteCapa: AjusteCapa;
  arquivo: MidiaProdutoGestao | null;
  pendenciasPublicacao: PendenciaPublicacao[];
}

/**
 * A API omite os campos nulos no JSON: preenche os ausentes com null para o resto da tela
 * poder comparar com null (e o "alterado" do formulario nao ver diferenca falsa).
 */
export function normalizarProduto(bruto: Partial<ProdutoGestao> & { id: number }): ProdutoGestao {
  return {
    ...bruto,
    nome: bruto.nome ?? '',
    slug: bruto.slug ?? '',
    descricao: bruto.descricao ?? null,
    codigoCategoria: bruto.codigoCategoria ?? null,
    nomeCategoria: bruto.nomeCategoria ?? null,
    sistemasCompativeis: bruto.sistemasCompativeis ?? [],
    preco: bruto.preco ?? null,
    status: bruto.status ?? 'RASCUNHO',
    slugFixo: bruto.slugFixo ?? false,
    dataCriacao: bruto.dataCriacao ?? '',
    nomeLoja: bruto.nomeLoja ?? '',
    dominioLoja: bruto.dominioLoja ?? '',
    capa: bruto.capa ?? null,
    posicaoCapa: bruto.posicaoCapa ?? POSICAO_CENTRO,
    ajusteCapa: bruto.ajusteCapa ?? 'INTEIRA',
    arquivo: bruto.arquivo ?? null,
    pendenciasPublicacao: bruto.pendenciasPublicacao ?? [],
  };
}

export interface ProdutoRascunho {
  nome: string;
  descricao: string | null;
  codigoCategoria: string | null;
  sistemasCompativeis: string[];
  preco: number | null;
}

export interface RegrasCadastroProduto {
  precoMinimo: number;
  tituloMaximo: number;
  descricaoMaxima: number;
  sistemasMaximo: number;
  capaTamanhoMaximoBytes: number;
  capaFormatos: string[];
  arquivoTamanhoMaximoBytes: number;
  arquivoExtensoes: string[];
  declaracaoTitularidade: TextoDeclaracao;
}

/** Texto vigente da declaracao de titularidade (F1.4): vem da API, nunca fica escrito no front. */
export interface TextoDeclaracao {
  versao: string;
  texto: string;
}

/** O que vai para a API depois que o artesao marca a caixa, com a versao do texto que ele leu. */
export interface DeclaracaoMarcada {
  aceita: true;
  versao: string;
}

/**
 * Produto publicado: mudar titulo ou descricao pede nova declaracao (trocar o arquivo tambem).
 * Mesma regra de `DeclaracaoTitularidade.ofertaMudou` no backend, que e quem exige.
 */
export function ofertaMudou(antes: ProdutoRascunho, depois: ProdutoRascunho): boolean {
  const limpa = (texto: string | null) => texto?.trim() || null;
  return antes.nome.trim() !== depois.nome.trim() || limpa(antes.descricao) !== limpa(depois.descricao);
}

export interface EnvioArquivo {
  urlEnvio: string;
  contentType: string;
  chave: string;
  expiraEm: string;
}

export interface DownloadArquivo {
  url: string;
  nomeArquivo: string;
  expiraEm: string;
}

/** Progresso do envio do arquivo: percentual (0-100) ate terminar com o produto atualizado. */
export type EtapaEnvioArquivo =
  | { tipo: 'progresso'; percentual: number }
  | { tipo: 'conferindo' }
  | { tipo: 'concluido'; produto: ProdutoGestao };

/** Sugestoes do campo "Sistemas compativeis"; o artesao tambem pode digitar outro. */
export const SISTEMAS_SUGERIDOS = [
  'D&D 5e',
  'Pathfinder',
  'Tormenta 20',
  'Ordem Paranormal',
  'Call of Cthulhu',
  'Sistema próprio',
  'Agnóstico',
] as const;

export const ROTULO_PENDENCIA: Record<PendenciaPublicacao, string> = {
  DESCRICAO: 'Descrição',
  CATEGORIA: 'Categoria',
  SISTEMA_COMPATIVEL: 'Sistema compatível',
  PRECO: 'Preço',
  CAPA: 'Capa',
  ARQUIVO: 'Arquivo do produto',
};

export const ROTULO_STATUS: Record<StatusProduto, string> = {
  RASCUNHO: 'Rascunho',
  PUBLICADO: 'Publicado',
  DESATIVADO: 'Desativado',
};

/** Extensao em minusculas, sem o ponto ('' se nao houver). */
export function extensaoArquivo(nome: string): string {
  const ponto = nome.lastIndexOf('.');
  return ponto < 0 || ponto === nome.length - 1 ? '' : nome.slice(ponto + 1).toLowerCase();
}

/** Mesma conferencia do backend, antes de enviar: evita esperar um upload que sera recusado. */
export function validarArquivoProduto(arquivo: File, regras: RegrasCadastroProduto): string | null {
  if (!regras.arquivoExtensoes.includes(extensaoArquivo(arquivo.name))) {
    return `Formato não aceito. Envie um arquivo ${listarExtensoes(regras.arquivoExtensoes)}.`;
  }
  if (arquivo.size === 0) {
    return 'O arquivo está vazio.';
  }
  if (arquivo.size > regras.arquivoTamanhoMaximoBytes) {
    return `O arquivo deve ter no máximo ${formatarTamanho(regras.arquivoTamanhoMaximoBytes)}.`;
  }
  return null;
}

export function validarCapa(arquivo: File, regras: RegrasCadastroProduto): string | null {
  if (!regras.capaFormatos.includes(extensaoArquivo(arquivo.name))) {
    return 'A capa deve ser uma imagem JPG, PNG ou WebP.';
  }
  if (arquivo.size > regras.capaTamanhoMaximoBytes) {
    return `A capa deve ter no máximo ${formatarTamanho(regras.capaTamanhoMaximoBytes)}.`;
  }
  return null;
}

export function listarExtensoes(extensoes: string[]): string {
  const comPonto = extensoes.map(e => '.' + e);
  return comPonto.length > 1
    ? comPonto.slice(0, -1).join(', ') + ' ou ' + comPonto[comPonto.length - 1]
    : comPonto.join('');
}

export function formatarTamanho(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${Number.isInteger(mb) ? mb : mb.toFixed(1).replace('.', ',')} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} bytes`;
}

export function formatarPreco(valor: number | null): string {
  if (valor === null || valor === undefined) {
    return '';
  }
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
}

/**
 * Le o preco digitado ("19,90", "R$ 19,90", "19.90") em reais. Vazio = null;
 * texto que nao e numero = NaN (o formulario mostra o erro).
 */
export function lerPreco(texto: string): number | null {
  const limpo = (texto ?? '').replace(/R\$/i, '').replace(/\s/g, '');
  if (!limpo) {
    return null;
  }
  const normalizado = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) {
    return Number.NaN;
  }
  return Number(normalizado);
}
