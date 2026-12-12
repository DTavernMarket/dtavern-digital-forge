import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, switchMap } from 'rxjs';
import { CapaProdutoComponent } from '../../components/capa-produto/capa-produto.component';
import { JanelaDeclaracaoComponent } from '../../components/janela-declaracao/janela-declaracao.component';
import { JanelaComponent } from '../../components/janela/janela.component';
import { urlPublicaProduto } from '../../models/loja-publica';
import { DeclaracaoMarcada, formatarPreco, ProdutoGestao, ROTULO_STATUS } from '../../models/produto-gestao';
import { ArtesaoService } from '../../services/artesao.service';
import { GestaoProdutoService } from '../../services/gestao-produto.service';
import { copiarTexto } from '../../utils/copiar-texto';
import { mensagemDoErro } from '../../utils/erro-produto';

/** Lista de produtos do artesao (F1.4), em /conta/loja/produtos: publicar, despublicar, excluir. */
@Component({
  selector: 'app-produtos',
  standalone: true,
  imports: [RouterLink, CapaProdutoComponent, JanelaComponent, JanelaDeclaracaoComponent],
  host: { '(document:click)': 'aoClicarFora($event)' },
  template: `
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 class="font-medieval text-2xl font-bold text-scroll-beige sm:text-3xl">Produtos</h1>
      <a routerLink="/conta/loja/produtos/novo" class="inline-flex min-h-[44px] items-center rounded-lg bg-candlelight-gold px-4 py-2 text-sm font-semibold text-tavern-wood transition-colors hover:bg-warm-amber focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-candlelight-gold">
        Novo produto
      </a>
    </div>

    <p class="mb-3 min-h-[1.5rem] break-words text-sm" role="status" [class]="aviso()?.erro ? 'text-[#ffb4a6]' : 'text-scroll-beige/85'">{{ aviso()?.texto }}</p>

    <div class="folha" [attr.aria-busy]="carregando()">
      @if (carregando()) {
        <div class="space-y-3 p-4" role="status">
          <span class="sr-only">Carregando produtos</span>
          @for (i of [1, 2, 3]; track i) { <div class="campo-skeleton h-20 rounded-lg"></div> }
        </div>
      } @else if (erroCarregar()) {
        <div class="p-6" role="alert">
          <p class="aviso-erro">Os produtos não carregaram.</p>
          <button type="button" class="botao-secundario mt-3" (click)="carregar()">Tentar de novo</button>
        </div>
      } @else if (!produtos().length) {
        <div class="px-4 py-12 text-center">
          <p class="font-medium">Sua estante está vazia.</p>
          <p class="mx-auto mt-1 max-w-sm text-sm text-midnight-brown/70">Comece só pelo título do primeiro produto. O resto você completa quando quiser.</p>
        </div>
      } @else {
        <ul class="divide-y divide-brass-accent/25">
          @for (produto of produtos(); track produto.id) {
            <li class="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:flex-nowrap sm:px-5">
              <a [routerLink]="['/conta/loja/produtos', produto.id, 'editar']" class="item-produto" [attr.aria-label]="'Editar ' + produto.nome">
                <span class="relative block h-[4.5rem] w-24 shrink-0 overflow-hidden rounded-md border border-brass-accent/40 bg-midnight-brown/10">
                  <app-capa-produto [url]="produto.capa?.url ?? null" [ajuste]="produto.ajusteCapa" [posicao]="produto.posicaoCapa" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="line-clamp-2 break-words font-semibold leading-snug">{{ produto.nome }}</span>
                  <span class="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-midnight-brown/75">
                    <span class="status" [attr.data-status]="produto.status">{{ rotuloStatus[produto.status] }}</span>
                    <span class="tabular-nums">{{ precoDe(produto) }}</span>
                    @if (produto.pendenciasPublicacao.length) {
                      <span>Falta {{ produto.pendenciasPublicacao.length }} {{ produto.pendenciasPublicacao.length === 1 ? 'item' : 'itens' }} para publicar</span>
                    }
                  </span>
                </span>
              </a>

              <div class="relative flex w-full items-center gap-2 sm:w-auto sm:shrink-0" data-acoes>
                @if (produto.status === 'PUBLICADO') {
                  <a [routerLink]="rotaPublica(produto)" class="botao-secundario flex-1 sm:flex-none">Ver página</a>
                } @else if (produto.pendenciasPublicacao.length) {
                  <a [routerLink]="['/conta/loja/produtos', produto.id, 'editar']" class="botao-secundario flex-1 sm:flex-none">Completar</a>
                } @else {
                  <button type="button" class="botao-principal flex-1 sm:flex-none" [disabled]="ocupado() === produto.id" (click)="pedirPublicacao(produto)">Publicar</button>
                }
                <button type="button" class="botao-secundario !w-11 shrink-0 !px-0" [id]="'mais-' + produto.id" aria-haspopup="menu"
                        [attr.aria-expanded]="menu() === produto.id" [attr.aria-label]="'Mais ações de ' + produto.nome"
                        [disabled]="ocupado() === produto.id" (click)="alternarMenu(produto.id)">
                  <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
                </button>

                @if (menu() === produto.id) {
                  <div role="menu" class="menu" [attr.aria-label]="'Ações de ' + produto.nome" (keydown)="teclaNoMenu($event)">
                    <a role="menuitem" class="item" [routerLink]="['/conta/loja/produtos', produto.id, 'editar']">Editar</a>
                    <a role="menuitem" class="item" [routerLink]="['/conta/loja/produtos', produto.id, 'previa']">Ver prévia</a>
                    @if (produto.status === 'PUBLICADO') {
                      <button type="button" role="menuitem" class="item" (click)="copiarLink(produto)">Copiar link do produto</button>
                      <button type="button" role="menuitem" class="item" (click)="despublicar(produto)">Despublicar</button>
                    }
                    <button type="button" role="menuitem" class="item item-perigo" (click)="pedirExclusao(produto)">Excluir</button>
                  </div>
                }
              </div>
            </li>
          }
        </ul>
      }
    </div>

    @if (publicando(); as produto) {
      <app-janela-declaracao
        [titulo]="'Publicar “' + produto.nome + '”'"
        explicacao="O produto aparece na sua loja assim que você confirmar. Você pode despublicar quando quiser."
        rotuloConfirmar="Publicar"
        rotuloOcupada="Publicando..."
        [ocupada]="ocupado() === produto.id"
        [erro]="erroJanela()"
        (confirmar)="publicar(produto, $event)"
        (cancelar)="publicando.set(null)"
      />
    }

    @if (excluindo(); as produto) {
      <app-janela [titulo]="'Excluir “' + produto.nome + '”?'" [ocupada]="ocupado() === produto.id" (fechar)="excluindo.set(null)">
        <p class="mt-2 text-sm leading-relaxed text-midnight-brown/80">
          O produto, a capa e o arquivo são apagados, e não dá para desfazer.
          Se ele já foi vendido, sai da sua loja, e quem comprou continua com acesso ao arquivo.
        </p>
        @if (erroJanela()) { <p class="aviso-erro mt-4" role="alert">{{ erroJanela() }}</p> }
        <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" class="botao-secundario" [disabled]="ocupado() === produto.id" (click)="excluindo.set(null)">Manter produto</button>
          <button type="button" class="botao-perigo-cheio" [disabled]="ocupado() === produto.id" (click)="excluir(produto)">
            {{ ocupado() === produto.id ? 'Excluindo...' : 'Excluir produto' }}
          </button>
        </div>
      </app-janela>
    }
  `,
  styles: [`
    .item-produto {
      display: flex;
      min-width: 0;
      flex: 1 1 100%;
      align-items: center;
      gap: 0.9rem;
      border-radius: 0.5rem;
    }

    @media (min-width: 640px) { .item-produto { flex-basis: 0; } }

    .item-produto:hover .font-semibold { text-decoration: underline; text-underline-offset: 3px; }
    .item-produto:focus-visible { outline: 2px solid #c58b3d; outline-offset: 4px; }

    .status {
      border-radius: 9999px;
      background: rgba(197, 139, 61, 0.2);
      padding: 0.05rem 0.6rem;
      font-size: 0.75rem;
      font-weight: 600;
      color: #7a4f22;
    }

    .status[data-status='PUBLICADO'] { background: rgba(63, 107, 42, 0.15); color: #3f6b2a; }
    .status[data-status='DESATIVADO'] { background: rgba(28, 15, 10, 0.1); color: rgba(28, 15, 10, 0.75); }

    .menu {
      position: absolute;
      right: 0;
      top: calc(100% + 0.35rem);
      z-index: 20;
      width: max-content;
      min-width: 13rem;
      border: 1px solid rgba(197, 139, 61, 0.6);
      border-radius: 0.6rem;
      background: #fbf5ea;
      padding: 0.3rem;
      box-shadow: 0 14px 30px -12px rgba(0, 0, 0, 0.55);
    }

    .item {
      display: flex;
      min-height: 44px;
      width: 100%;
      align-items: center;
      border-radius: 0.4rem;
      padding: 0 0.8rem;
      font-size: 0.9rem;
      text-align: left;
    }

    .item:hover, .item:focus-visible { background: rgba(197, 139, 61, 0.18); outline: none; }
    .item:focus-visible { box-shadow: inset 0 0 0 2px #c58b3d; }
    .item-perigo { color: #8b2a1e; }
  `]
})
export class ProdutosComponent implements OnInit {
  private artesao = inject(ArtesaoService);
  private gestao = inject(GestaoProdutoService);
  private destroyRef = inject(DestroyRef);

  readonly rotuloStatus = ROTULO_STATUS;

  produtos = signal<ProdutoGestao[]>([]);
  carregando = signal(true);
  erroCarregar = signal(false);
  aviso = signal<{ texto: string; erro?: boolean } | null>(null);

  /** Id do produto com o menu aberto, e do que tem uma acao em andamento. */
  menu = signal<number | null>(null);
  ocupado = signal<number | null>(null);

  publicando = signal<ProdutoGestao | null>(null);
  excluindo = signal<ProdutoGestao | null>(null);
  erroJanela = signal('');

  ngOnInit() {
    this.carregar();
  }

  carregar() {
    this.carregando.set(true);
    this.erroCarregar.set(false);
    this.artesao.getMeLoja().pipe(
      switchMap(loja => this.gestao.listarDaLoja(loja.dominio)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: produtos => {
        this.produtos.set(produtos);
        this.carregando.set(false);
      },
      error: () => {
        this.erroCarregar.set(true);
        this.carregando.set(false);
      }
    });
  }

  precoDe(produto: ProdutoGestao): string {
    return produto.preco === null ? 'Sem preço' : formatarPreco(produto.preco);
  }

  rotaPublica(produto: ProdutoGestao): string[] {
    return ['/artesao', produto.dominioLoja, 'produto', produto.slug];
  }

  // ---------------------------------------------------------------------- menu

  alternarMenu(id: number) {
    const abrir = this.menu() !== id;
    this.menu.set(abrir ? id : null);
    if (abrir) {
      setTimeout(() => {
        const itens = this.itensDoMenu();
        itens[0]?.focus({ preventScroll: true });
        itens.at(-1)?.scrollIntoView({ block: 'nearest' });
      });
    }
  }

  aoClicarFora(evento: Event) {
    if (this.menu() !== null && !(evento.target as HTMLElement).closest?.('[data-acoes]')) {
      this.menu.set(null);
    }
  }

  teclaNoMenu(evento: KeyboardEvent) {
    if (evento.key === 'Escape') {
      evento.preventDefault();
      this.fecharMenu();
      return;
    }
    if (evento.key === 'Tab') {
      this.menu.set(null);
      return;
    }
    const passo = evento.key === 'ArrowDown' ? 1 : evento.key === 'ArrowUp' ? -1 : 0;
    if (passo) {
      evento.preventDefault();
      const itens = this.itensDoMenu();
      const atual = itens.indexOf(document.activeElement as HTMLElement);
      itens[(atual + passo + itens.length) % itens.length]?.focus();
    }
  }

  /** Fecha e devolve o foco ao botao, para quem usa teclado nao se perder. */
  private fecharMenu() {
    const id = this.menu();
    this.menu.set(null);
    if (id !== null) {
      document.getElementById(`mais-${id}`)?.focus();
    }
  }

  private itensDoMenu(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>('.menu [role=menuitem]'));
  }

  // --------------------------------------------------------------------- acoes

  async copiarLink(produto: ProdutoGestao) {
    this.fecharMenu();
    const url = urlPublicaProduto(produto.dominioLoja, produto.slug);
    this.aviso.set({ texto: await copiarTexto(url) ? `Link de “${produto.nome}” copiado.` : `Copie daqui: ${url}` });
  }

  pedirPublicacao(produto: ProdutoGestao) {
    this.erroJanela.set('');
    this.publicando.set(produto);
  }

  publicar(produto: ProdutoGestao, declaracao: DeclaracaoMarcada) {
    this.erroJanela.set('');
    this.executar(produto, this.gestao.publicar(produto.id, declaracao), {
      feito: atualizado => {
        this.trocar(atualizado);
        this.publicando.set(null);
        this.aviso.set({ texto: `“${produto.nome}” está publicado na sua loja.` });
      },
      falhou: erro => this.erroJanela.set(mensagemDoErro(erro, 'Não foi possível publicar. Tente de novo.'))
    });
  }

  despublicar(produto: ProdutoGestao) {
    this.fecharMenu();
    this.aviso.set(null);
    this.executar(produto, this.gestao.despublicar(produto.id), {
      feito: atualizado => {
        this.trocar(atualizado);
        this.aviso.set({ texto: `“${produto.nome}” saiu da sua loja. Publique de novo quando quiser.` });
      },
      falhou: erro => this.aviso.set({ texto: mensagemDoErro(erro, 'Não foi possível despublicar. Tente de novo.'), erro: true })
    });
  }

  pedirExclusao(produto: ProdutoGestao) {
    this.fecharMenu();
    this.erroJanela.set('');
    this.excluindo.set(produto);
  }

  excluir(produto: ProdutoGestao) {
    this.erroJanela.set('');
    this.executar(produto, this.gestao.excluir(produto.id), {
      feito: () => {
        this.produtos.update(lista => lista.filter(p => p.id !== produto.id));
        this.excluindo.set(null);
        this.aviso.set({ texto: `“${produto.nome}” foi excluído.` });
      },
      falhou: erro => this.erroJanela.set(mensagemDoErro(erro, 'Não foi possível excluir. Tente de novo.'))
    });
  }

  private executar<T>(produto: ProdutoGestao, pedido: Observable<T>,
    fim: { feito: (resultado: T) => void; falhou: (erro: HttpErrorResponse) => void }) {
    this.ocupado.set(produto.id);
    pedido.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: resultado => {
        this.ocupado.set(null);
        fim.feito(resultado);
      },
      error: (erro: HttpErrorResponse) => {
        this.ocupado.set(null);
        fim.falhou(erro);
      }
    });
  }

  private trocar(produto: ProdutoGestao) {
    this.produtos.update(lista => lista.map(p => (p.id === produto.id ? produto : p)));
  }
}
