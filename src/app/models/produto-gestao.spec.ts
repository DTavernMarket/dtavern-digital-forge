import {
  extensaoArquivo,
  formatarTamanho,
  lerPreco,
  listarExtensoes,
  ofertaMudou,
  ProdutoRascunho,
  RegrasCadastroProduto,
  validarArquivoProduto,
  validarCapa
} from './produto-gestao';
import { ehRequisicaoDaApi } from '../config/auth.interceptor';
import { environment } from '../../environment/environment';

const REGRAS: RegrasCadastroProduto = {
  precoMinimo: 5,
  tituloMaximo: 100,
  descricaoMaxima: 2000,
  sistemasMaximo: 10,
  capaTamanhoMaximoBytes: 5 * 1024 * 1024,
  capaFormatos: ['jpg', 'jpeg', 'png', 'webp'],
  arquivoTamanhoMaximoBytes: 500 * 1024 * 1024,
  arquivoExtensoes: ['pdf', 'png', 'jpg', 'jpeg', 'zip', 'mp3', 'wav'],
  declaracaoTitularidade: { versao: '1.0', texto: 'Declaro.' },
};

/** File com tamanho declarado sem alocar o conteudo (500 MB nao cabem num teste). */
function arquivo(nome: string, tamanho: number): File {
  const f = new File(['x'], nome);
  Object.defineProperty(f, 'size', { value: tamanho });
  return f;
}

describe('produto-gestao (F1.3)', () => {
  it('le o preco digitado em reais', () => {
    expect(lerPreco('')).toBeNull();
    expect(lerPreco('19,90')).toBe(19.9);
    expect(lerPreco('R$ 1.234,50')).toBe(1234.5);
    expect(lerPreco('19.90')).toBe(19.9);
    expect(lerPreco('5')).toBe(5);
    expect(lerPreco('19,999')).toBeNaN();
    expect(lerPreco('abc')).toBeNaN();
  });

  it('confere extensao e tamanho do arquivo antes de enviar', () => {
    expect(validarArquivoProduto(arquivo('Aventura.PDF', 1000), REGRAS)).toBeNull();
    expect(validarArquivoProduto(arquivo('tokens.zip', REGRAS.arquivoTamanhoMaximoBytes), REGRAS)).toBeNull();
    expect(validarArquivoProduto(arquivo('virus.exe', 1000), REGRAS)).toContain('Formato não aceito');
    expect(validarArquivoProduto(arquivo('tokens.zip', REGRAS.arquivoTamanhoMaximoBytes + 1), REGRAS))
      .toBe('O arquivo deve ter no máximo 500 MB.');
    expect(validarArquivoProduto(arquivo('vazio.pdf', 0), REGRAS)).toBe('O arquivo está vazio.');
  });

  it('confere formato e tamanho da capa', () => {
    expect(validarCapa(arquivo('capa.webp', 1000), REGRAS)).toBeNull();
    expect(validarCapa(arquivo('capa.gif', 1000), REGRAS)).toContain('JPG, PNG ou WebP');
    expect(validarCapa(arquivo('capa.png', REGRAS.capaTamanhoMaximoBytes + 1), REGRAS)).toContain('5 MB');
  });

  it('formata extensoes e tamanhos para as mensagens', () => {
    expect(extensaoArquivo('mapa.final.JPG')).toBe('jpg');
    expect(extensaoArquivo('semextensao')).toBe('');
    expect(listarExtensoes(['pdf', 'zip', 'wav'])).toBe('.pdf, .zip ou .wav');
    expect(formatarTamanho(500 * 1024 * 1024)).toBe('500 MB');
    expect(formatarTamanho(1.5 * 1024 * 1024)).toBe('1,5 MB');
    expect(formatarTamanho(2048)).toBe('2 KB');
  });

  it('so manda o token para a API, nunca para o bucket', () => {
    expect(ehRequisicaoDaApi(`${environment.apiBaseUrl}/produtos/1`)).toBeTrue();
    expect(ehRequisicaoDaApi('https://bucket.r2.cloudflarestorage.com/produtos/x?X-Amz-Signature=1')).toBeFalse();
    expect(ehRequisicaoDaApi('http://localhost:4566/dt-products/produtos/x')).toBeFalse();
  });

  it('so titulo e descricao pedem nova declaracao ao salvar um publicado (F1.4)', () => {
    const antes: ProdutoRascunho = { nome: 'Mapa', descricao: null, codigoCategoria: 'MAPA', sistemasCompativeis: [], preco: 10 };
    expect(ofertaMudou(antes, { ...antes, nome: ' Mapa ', descricao: '  ', preco: 20, codigoCategoria: 'TOKEN' })).toBeFalse();
    expect(ofertaMudou(antes, { ...antes, nome: 'Outro' })).toBeTrue();
    expect(ofertaMudou(antes, { ...antes, descricao: 'Nova' })).toBeTrue();
  });
});
