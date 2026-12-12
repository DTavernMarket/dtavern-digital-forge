import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BehaviorSubject, of } from 'rxjs';
import { aceitePendenteInterceptor } from '../../config/aceite-pendente.interceptor';
import { AuthService } from '../../services/auth.service';
import { PaginaLojaComponent } from './pagina-loja.component';

const LOJA = { dominio: 'taverna', nome: 'Taverna do José', descricao: 'Mapas.', links: [] };
const VAZIO = { content: [], page: 0, size: 12, totalElements: 0, totalPages: 1 };

describe('PaginaLojaComponent', () => {
  let http: HttpTestingController;
  let usuario: { uid: string } | null;

  beforeEach(() => {
    usuario = null;
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([{ path: 'artesao/:endereco', component: PaginaLojaComponent }]),
        provideHttpClient(withInterceptors([aceitePendenteInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { initialized$: of(true), currentUser$: new BehaviorSubject(null), getCurrentUser: () => usuario },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const responder = (fim: string, corpo: object, status = 200) =>
    http.expectOne(r => r.url.endsWith(fim)).flush(corpo, { status, statusText: String(status) });

  async function abrir(url = '/artesao/taverna') {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return {
      texto: async () => {
        await harness.fixture.whenStable();
        return (harness.routeNativeElement!.querySelector('main') as HTMLElement).textContent ?? '';
      },
    };
  }

  it('visitante ve os produtos publicados, com preco em reais', async () => {
    const pagina = await abrir();
    responder('/client/lojas/taverna', LOJA);
    responder('/client/lojas/taverna/produtos', {
      ...VAZIO, totalElements: 1, content: [{ id: 1, slug: 'mapa', nome: 'Mapa da cripta', preco: 19.9, nomeCategoria: 'Mapas' }],
    });
    const texto = (await pagina.texto()).replace(/ /g, ' ');
    expect(texto).toContain('Taverna do José');
    expect(texto).toContain('Mapa da cripta');
    expect(texto).toContain('R$ 19,90');
  });

  it('loja inexistente mostra o aviso amigavel', async () => {
    const pagina = await abrir();
    responder('/client/lojas/taverna', {}, 404);
    responder('/client/lojas/taverna/produtos', {}, 404);
    expect(await pagina.texto()).toContain('Não há loja neste endereço');
  });

  it('falha da API nao vira 404', async () => {
    const pagina = await abrir();
    responder('/client/lojas/taverna', {}, 500);
    responder('/client/lojas/taverna/produtos', {}, 500);
    expect(await pagina.texto()).toContain('A loja não carregou');
  });

  it('catalogo vazio: visitante ve "Em breve" e nao ha consulta a conta', async () => {
    const pagina = await abrir();
    responder('/client/lojas/taverna', LOJA);
    responder('/client/lojas/taverna/produtos', VAZIO);
    expect(await pagina.texto()).toContain('Em breve');
  });

  it('catalogo vazio: o dono ve o atalho para o primeiro produto', async () => {
    usuario = { uid: 'u1' };
    const pagina = await abrir();
    responder('/client/lojas/taverna', LOJA);
    responder('/client/lojas/taverna/produtos', VAZIO);
    responder('/lojas/me', { dominio: 'taverna', nomeLoja: 'Taverna' });
    responder('/lojas/taverna/todos-produtos', []);
    expect(await pagina.texto()).toContain('Cadastrar meu primeiro produto');
  });

  it('catalogo vazio: o dono que so tem rascunhos e levado aos produtos', async () => {
    usuario = { uid: 'u1' };
    const pagina = await abrir();
    responder('/client/lojas/taverna', LOJA);
    responder('/client/lojas/taverna/produtos', VAZIO);
    responder('/lojas/me', { dominio: 'taverna', nomeLoja: 'Taverna' });
    responder('/lojas/taverna/todos-produtos', [{ id: 1, nome: 'Rascunho' }]);
    expect(await pagina.texto()).toContain('Seus produtos ainda são rascunhos');
  });

  it('conta com aceite pendente continua na pagina da loja', async () => {
    usuario = { uid: 'u1' };
    const pagina = await abrir();
    responder('/client/lojas/taverna', LOJA);
    responder('/client/lojas/taverna/produtos', VAZIO);
    responder('/lojas/me', { codigoErro: 'ACEITE_PENDENTE' }, 403);
    expect(await pagina.texto()).toContain('Em breve');
    expect(TestBed.inject(Router).url).toBe('/artesao/taverna');
  });

  it('?pagina= alem do fim vai para a ultima pagina', async () => {
    const pagina = await abrir('/artesao/taverna?pagina=99');
    responder('/client/lojas/taverna', LOJA);
    responder('/client/lojas/taverna/produtos', { ...VAZIO, page: 98, totalElements: 14, totalPages: 2 });
    await pagina.texto();
    expect(TestBed.inject(Router).url).toBe('/artesao/taverna?pagina=2');
    const segunda = http.expectOne(r => r.url.endsWith('/produtos'));
    expect(segunda.request.params.get('page')).toBe('1');
    segunda.flush({ ...VAZIO, page: 1, totalElements: 14, totalPages: 2, content: [{ id: 13, slug: 'x', nome: 'Treze' }] });
    expect(await pagina.texto()).toContain('Página 2 de 2');
  });
});
