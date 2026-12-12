import type { Config, Context } from '@netlify/edge-functions';
import { inserirPreVisualizacao, type LojaPreVisualizacao } from '../lib/pre-visualizacao.ts';

declare const Netlify: { env: { get(nome: string): string | undefined } };

/** Depois disso a pagina sai sem as tags da loja: quem visita nao espera uma API lenta. */
const ESPERA_MAXIMA_MS = 3000;

/**
 * Pre-visualizacao do link da loja (F1.2). WhatsApp, Discord, Instagram e X nao rodam JavaScript,
 * entao o nome, a descricao e a imagem da loja precisam vir prontos no HTML.
 *
 * Exige a variavel DTAVERN_API_URL no Netlify (escopo Functions), com a URL da API ate /api/v1. Se
 * ela faltar ou a API falhar, a pagina abre normalmente, so sem a pre-visualizacao.
 */
export default async (requisicao: Request, contexto: Context) => {
  const [resposta, consulta] = await Promise.all([
    contexto.next(),
    buscarLoja(contexto.params['endereco'] ?? ''),
  ]);

  if (!(resposta.headers.get('content-type') ?? '').includes('text/html')) {
    return resposta;
  }

  const cabecalhos = new Headers(resposta.headers);
  // O corpo muda: estes valem para o index.html original.
  for (const nome of ['content-length', 'content-encoding', 'etag', 'last-modified']) {
    cabecalhos.delete(nome);
  }

  if (consulta === 'falhou') {
    return new Response(resposta.body, { status: resposta.status, headers: cabecalhos });
  }

  cabecalhos.set('netlify-cdn-cache-control', 'public, s-maxage=60');
  if (consulta === 'inexistente') {
    // O Angular mostra o 404 amigavel; o status evita que buscadores indexem o endereco.
    return new Response(resposta.body, { status: 404, headers: cabecalhos });
  }

  const html = inserirPreVisualizacao(await resposta.text(), consulta, new URL(requisicao.url).origin);
  return new Response(html, { status: resposta.status, headers: cabecalhos });
};

async function buscarLoja(endereco: string): Promise<LojaPreVisualizacao | 'inexistente' | 'falhou'> {
  const api = Netlify.env.get('DTAVERN_API_URL')?.replace(/\/+$/, '');
  if (!api) {
    console.warn('DTAVERN_API_URL nao configurada: link da loja sem pre-visualizacao.');
    return 'falhou';
  }
  try {
    const resposta = await fetch(`${api}/client/lojas/${encodeURIComponent(decodificar(endereco))}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
    });
    if (resposta.ok) {
      return await resposta.json() as LojaPreVisualizacao;
    }
    // So o 404 da propria API conta: um 404 do proxy (API fora do ar) nao significa loja inexistente.
    const erro = resposta.status === 404 ? await resposta.json() as { codigoErro?: string } : null;
    return erro?.codigoErro === 'RECURSO_NAO_ENCONTRADO' ? 'inexistente' : 'falhou';
  } catch (erro) {
    console.warn('Falha ao consultar a loja para a pre-visualizacao:', erro);
    return 'falhou';
  }
}

function decodificar(valor: string): string {
  try {
    return decodeURIComponent(valor);
  } catch {
    return valor;
  }
}

export const config: Config = {
  path: '/artesao/:endereco',
  method: ['GET', 'HEAD'],
  cache: 'manual',
  onError: 'bypass',
};
