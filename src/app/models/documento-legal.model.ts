/** Uma versão de documento legal (GET /client/documentos-legais). */
export interface DocumentoLegal {
  id: number;
  tipo: 'TERMOS_USO' | 'POLITICA_PI' | 'POLITICA_PRIVACIDADE';
  slug: string;
  titulo: string;
  versao: string;
  /** Data/hora de início da vigência (ISO, sem fuso). */
  dataVigencia: string;
  rascunho: boolean;
  /** Só vem na consulta de um documento específico. */
  texto?: string;
  hashTexto?: string;
}

/** Trecho de texto de um parágrafo ou item de lista. */
export interface TrechoTexto {
  texto: string;
  negrito?: boolean;
  /** Link: interno (começa com "/") ou externo. */
  link?: string;
}

/** Bloco do documento, gerado a partir do Markdown simples guardado no banco. */
export type BlocoDocumento =
  | { tipo: 'titulo'; trechos: TrechoTexto[] }
  | { tipo: 'paragrafo'; trechos: TrechoTexto[] }
  | { tipo: 'lista'; itens: TrechoTexto[][] };

/**
 * Converte o Markdown dos documentos legais em blocos para o template.
 * Suporta só o necessário: "## " (título), parágrafos, "- " (lista), **negrito** e
 * [texto](link). Não gera HTML, então o texto não consegue injetar marcação na página.
 */
export function blocosDoDocumento(markdown: string | undefined): BlocoDocumento[] {
  const blocos: BlocoDocumento[] = [];
  let lista: TrechoTexto[][] | null = null;

  for (const linhaBruta of (markdown ?? '').split(/\r?\n/)) {
    const linha = linhaBruta.trim();
    if (!linha) {
      lista = null;
      continue;
    }
    if (linha.startsWith('- ')) {
      if (!lista) {
        lista = [];
        blocos.push({ tipo: 'lista', itens: lista });
      }
      lista.push(trechos(linha.slice(2)));
      continue;
    }
    lista = null;
    if (linha.startsWith('## ')) {
      blocos.push({ tipo: 'titulo', trechos: trechos(linha.slice(3)) });
    } else {
      blocos.push({ tipo: 'paragrafo', trechos: trechos(linha) });
    }
  }
  return blocos;
}

function trechos(texto: string): TrechoTexto[] {
  const resultado: TrechoTexto[] = [];
  const padrao = /\*\*(.+?)\*\*|\[(.+?)\]\((.+?)\)/g;
  let inicio = 0;
  let m: RegExpExecArray | null;
  while ((m = padrao.exec(texto)) !== null) {
    if (m.index > inicio) {
      resultado.push({ texto: texto.slice(inicio, m.index) });
    }
    if (m[1] !== undefined) {
      resultado.push({ texto: m[1], negrito: true });
    } else {
      resultado.push({ texto: m[2], link: m[3] });
    }
    inicio = padrao.lastIndex;
  }
  if (inicio < texto.length) {
    resultado.push({ texto: texto.slice(inicio) });
  }
  return resultado;
}

/** "2026-09-26T00:00:00" -> "26/09/2026" (a data de vigência não depende do fuso). */
export function dataVigenciaFormatada(dataVigencia: string | undefined): string {
  const [ano, mes, dia] = (dataVigencia ?? '').slice(0, 10).split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : '';
}
