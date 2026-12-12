import { HttpErrorResponse } from '@angular/common/http';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { normalizarProduto, ProdutoGestao } from '../../models/produto-gestao';
import { ArtesaoService } from '../../services/artesao.service';
import { GestaoProdutoService } from '../../services/gestao-produto.service';
import { ProdutosComponent } from './produtos.component';

const PRONTO = normalizarProduto({ id: 1, nome: 'Mapa', slug: 'mapa', preco: 9.9, dominioLoja: 'taverna', status: 'RASCUNHO' });
const INCOMPLETO = normalizarProduto({ id: 2, nome: 'Tokens', slug: 'tokens', dominioLoja: 'taverna', pendenciasPublicacao: ['CAPA'] });
const PUBLICADO = normalizarProduto({ id: 3, nome: 'Trilha', slug: 'trilha', preco: 12, dominioLoja: 'taverna', status: 'PUBLICADO' });

describe('ProdutosComponent (F1.4)', () => {
  let gestao: jasmine.SpyObj<GestaoProdutoService>;
  let fixture: ComponentFixture<ProdutosComponent>;

  async function abrir(produtos: ProdutoGestao[]) {
    gestao = jasmine.createSpyObj('GestaoProdutoService', ['regras', 'listarDaLoja', 'publicar', 'despublicar', 'excluir']);
    gestao.listarDaLoja.and.returnValue(of(produtos));
    gestao.regras.and.returnValue(of({ declaracaoTitularidade: { versao: '1.0', texto: 'Declaro que posso vender.' } } as any));
    TestBed.configureTestingModule({
      imports: [ProdutosComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: GestaoProdutoService, useValue: gestao },
        { provide: ArtesaoService, useValue: { getMeLoja: () => of({ dominio: 'taverna' }) } },
      ],
    });
    fixture = TestBed.createComponent(ProdutosComponent);
    await fixture.whenStable();
  }

  const texto = () => (fixture.nativeElement as HTMLElement).textContent!;
  const botao = (rotulo: string, raiz: ParentNode = fixture.nativeElement) =>
    Array.from(raiz.querySelectorAll<HTMLElement>('button, a')).find(b => b.textContent!.trim() === rotulo);
  const janela = () => fixture.nativeElement.querySelector('dialog') as HTMLDialogElement | null;

  async function clicar(elemento: HTMLElement | undefined) {
    expect(elemento).toBeDefined();
    elemento!.click();
    await fixture.whenStable();
  }

  it('oferece a acao certa para cada situacao', async () => {
    await abrir([PRONTO, INCOMPLETO, PUBLICADO]);
    const linhas = fixture.nativeElement.querySelectorAll('li');
    expect(botao('Publicar', linhas[0])).toBeDefined();
    expect(botao('Completar', linhas[1])).toBeDefined();
    expect(linhas[1].textContent).toContain('Falta 1 item para publicar');
    expect(botao('Ver página', linhas[2])!.getAttribute('href')).toBe('/artesao/taverna/produto/trilha');
  });

  it('so publica depois de marcar a declaracao, que vem desmarcada', async () => {
    await abrir([PRONTO]);
    gestao.publicar.and.returnValue(of({ ...PRONTO, status: 'PUBLICADO' } as ProdutoGestao));

    await clicar(botao('Publicar'));
    const caixa = janela()!.querySelector('input')!;
    const confirmar = botao('Publicar', janela()!) as HTMLButtonElement;
    expect(janela()!.textContent).toContain('Declaro que posso vender.');
    expect(caixa.checked).toBeFalse();
    expect(confirmar.disabled).toBeTrue();

    await clicar(caixa);
    await clicar(confirmar);

    expect(gestao.publicar).toHaveBeenCalledOnceWith(1, { aceita: true, versao: '1.0' });
    expect(janela()).toBeNull();
    expect(texto()).toContain('está publicado na sua loja');
    expect(botao('Ver página')).toBeDefined();
  });

  it('mostra na janela o que o backend recusou', async () => {
    await abrir([PRONTO]);
    gestao.publicar.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { codigoErro: 'PUBLICACAO_INCOMPLETA', mensagem: 'Produto incompleto.', detalhes: 'CAPA' },
    })));
    await clicar(botao('Publicar'));
    await clicar(janela()!.querySelector('input')!);
    await clicar(botao('Publicar', janela()!));
    expect(janela()!.querySelector('[role=alert]')!.textContent).toContain('Produto incompleto. Falta:');
  });

  it('exclui so depois da confirmacao', async () => {
    await abrir([PUBLICADO]);
    gestao.excluir.and.returnValue(of(undefined));
    await clicar(fixture.nativeElement.querySelector('#mais-3'));
    await clicar(botao('Excluir'));
    expect(gestao.excluir).not.toHaveBeenCalled();
    await clicar(botao('Excluir produto', janela()!));
    expect(gestao.excluir).toHaveBeenCalledOnceWith(3);
    expect(texto()).toContain('Sua estante está vazia.');
  });

  it('despublica pelo menu', async () => {
    await abrir([PUBLICADO]);
    gestao.despublicar.and.returnValue(of({ ...PUBLICADO, status: 'DESATIVADO' } as ProdutoGestao));
    await clicar(fixture.nativeElement.querySelector('#mais-3'));
    await clicar(botao('Despublicar'));
    expect(fixture.nativeElement.querySelector('.status').textContent).toContain('Desativado');
    expect(botao('Publicar')).toBeDefined();
  });
});
