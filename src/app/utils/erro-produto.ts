import { HttpErrorResponse } from '@angular/common/http';
import { PendenciaPublicacao, ROTULO_PENDENCIA } from '../models/produto-gestao';

/** Mensagem do backend (ErrorResponse) para as acoes de produto, ou o texto padrao. */
export function mensagemDoErro(erro: HttpErrorResponse | undefined, padrao: string): string {
  const corpo = erro?.error;
  if (corpo?.codigoErro === 'VALIDACAO_FALHOU' && corpo.detalhes) {
    return corpo.detalhes;
  }
  if (corpo?.codigoErro === 'PUBLICACAO_INCOMPLETA' && corpo.detalhes) {
    const faltam = String(corpo.detalhes).split(',').map(p => ROTULO_PENDENCIA[p as PendenciaPublicacao] ?? p);
    return `${corpo.mensagem} Falta: ${faltam.join(', ')}.`;
  }
  if (erro?.status === 403) {
    return corpo?.mensagem || 'Você só pode editar os produtos da sua loja.';
  }
  if (erro && erro.status >= 400 && erro.status < 500 && corpo?.mensagem) {
    return corpo.mensagem;
  }
  return padrao;
}
