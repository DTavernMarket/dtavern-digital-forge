import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { combineLatest, distinctUntilChanged, EMPTY, map, Observable, startWith, Subject, switchMap } from 'rxjs';
import { catchError, finalize, tap } from 'rxjs/operators';
import { BarraNavegacaoComponent } from '../../components/barra-navegacao/barra-navegacao.component';
import { IconeLinkComponent } from '../../components/icone-link/icone-link.component';
import { IconeRedeComponent } from '../../components/icone-rede/icone-rede.component';
import { RodapeComponent } from '../../components/rodape/rodape.component';
import { LojaResponse } from '../../models/artesao.model';
import { objectPosition } from '../../models/identidade-loja';
import { lerPagina, linksOrdenados, PaginaCatalogo, ProdutoVitrine, urlPublicaLoja } from '../../models/loja-publica';
import { formatarPreco } from '../../models/produto-gestao';
import { GestaoProdutoService } from '../../services/gestao-produto.service';
import { LojaPublicaService } from '../../services/loja-publica.service';
import { copiarTexto } from '../../utils/copiar-texto';

/** O que o dono ve quando o catalogo esta vazio (null = quem olha nao e o dono). */
type EstanteDoDono = 'sem-produtos' | 'so-rascunhos' | null;

/**
 * Pagina publica da loja (F1.2), em /artesao/{endereco}?pagina=N. Aberta a qualquer um, sem login.
 * O titulo e a imagem que aparecem ao compartilhar o link vem da edge function
 * netlify/edge-functions/pre-visualizacao-loja.ts, porque os robos nao rodam JavaScript.
 */
@Component({
  selector: 'app-pagina-loja',
  standalone: true,
  imports: [RouterLink, BarraNavegacaoComponent, RodapeComponent, IconeLinkComponent, IconeRedeComponent],
  template: `
    <div class="flex min-h-[100svh] flex-col bg-gradient-to-b from-midnight-brown via-tavern-wood to-midnight-brown">
      <app-barra-navegacao [isFixed]="true" />

      <main class="flex-1 pt-[3.75rem] sm:pt-20">
        @if (situacao() === 'nao-encontrada') {
          <section class="mx-auto flex max-w-xl flex-col items-center px-6 py-20 text-center sm:py-28">
            <div class="placa-vazia" aria-hidden="true"></div>
            <h1 class="mt-8 font-medieval text-2xl font-bold text-candlelight-gold sm:text-3xl">Não há loja neste endereço</h1>
            <p class="mt-3 text-scroll-beige/80">
              O link pode ter um erro de digitação, ou a loja mudou de endereço ou fechou. Se você recebeu o link do artesão, peça o endereço atual.
            </p>
            <a routerLink="/" class="botao-claro mt-8">Ir para o início</a>
          </section>
        } @else if (situacao() === 'erro') {
          <section class="mx-auto flex max-w-xl flex-col items-center px-6 py-20 text-center sm:py-28" role="alert">
            <h1 class="font-medieval text-2xl font-bold text-candlelight-gold sm:text-3xl">A loja não carregou</h1>
            <p class="mt-3 text-scroll-beige/80">Verifique a sua conexão e tente de novo.</p>
            <button type="button" class="botao-claro mt-8" (click)="tentarDeNovo()">Tentar de novo</button>
          </section>
        } @else {
          <header class="mx-auto w-full max-w-6xl sm:px-6" [attr.aria-busy]="situacao() === 'carregando'">
            <!-- Mesmo quadro 3:1 da Minha loja: o enquadramento que o artesao salvou aparece igual. -->
            <div class="relative aspect-[3/1] w-full overflow-hidden sm:rounded-2xl" [class.espera]="situacao() === 'carregando'">
              @if (loja()?.urlBanner; as banner) {
                <img [src]="banner" alt="" fetchpriority="high" class="h-full w-full object-cover" [style.object-position]="posicao(loja()!.posicaoBanner)" />
              } @else if (loja()) {
                <div class="tabuas h-full w-full"></div>
              }
            </div>

            <div class="px-4 sm:px-8">
              <div class="relative -mt-10 h-24 w-24 overflow-hidden rounded-2xl border-4 border-[#33200f] bg-tavern-wood shadow-lg sm:-mt-16 sm:h-32 sm:w-32" [class.espera]="situacao() === 'carregando'">
                @if (loja()?.urlLogo; as logo) {
                  <img [src]="logo" [alt]="'Logo da loja ' + loja()!.nome" class="h-full w-full object-cover" [style.object-position]="posicao(loja()!.posicaoLogo)" />
                } @else if (loja()) {
                  <span class="flex h-full w-full items-center justify-center font-medieval text-4xl font-bold text-candlelight-gold" aria-hidden="true">{{ inicial() }}</span>
                }
              </div>

              @if (loja(); as l) {
                <div class="mt-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-10">
                  <div class="min-w-0 max-w-2xl">
                    <div class="flex flex-wrap items-center gap-x-2">
                      <div class="flex min-w-0 max-w-full items-center gap-x-1">
                        <h1 class="min-w-0 break-words font-medieval text-2xl font-bold leading-tight text-scroll-beige sm:text-4xl">{{ l.nome }}</h1>
                        <button type="button" class="link-rede shrink-0" aria-label="Copiar link da loja" title="Copiar link da loja" (click)="copiarLink()">
                          <app-icone-link />
                        </button>
                      </div>
                      <span class="min-w-0 break-all text-sm text-scroll-beige/80" aria-live="polite">
                        @if (avisoLink() === 'copiado') { Link copiado. }
                        @if (avisoLink() === 'falhou') { Copie daqui: {{ linkDaLoja() }} }
                      </span>
                    </div>
                    @if (l.descricao) {
                      <p id="descricao-loja" class="mt-3 whitespace-pre-line break-words leading-relaxed text-scroll-beige/80" [class.line-clamp-4]="descricaoLonga() && !descricaoAberta()">{{ l.descricao }}</p>
                      @if (descricaoLonga()) {
                        <button type="button" class="texto-acao" aria-controls="descricao-loja" [attr.aria-expanded]="descricaoAberta()" (click)="descricaoAberta.set(!descricaoAberta())">
                          {{ descricaoAberta() ? 'Mostrar menos' : 'Ler tudo' }}
                        </button>
                      }
                    }
                  </div>
                  @if (links().length) {
                    <ul class="-ml-2.5 flex shrink-0 flex-wrap md:ml-0" aria-label="Redes da loja">
                      @for (link of links(); track link.tipo) {
                        <li>
                          <a [href]="link.url" target="_blank" rel="noopener noreferrer nofollow ugc" class="link-rede" [attr.aria-label]="link.rotulo + ' (abre em outra aba)'" [title]="link.rotulo">
                            <app-icone-rede [tipo]="link.tipo" />
                          </a>
                        </li>
                      }
                    </ul>
                  }
                </div>
              } @else {
                <div class="mt-5 space-y-3" aria-hidden="true">
                  <div class="espera h-8 w-64 max-w-full rounded"></div>
                  <div class="espera h-4 w-full max-w-lg rounded"></div>
                </div>
              }
            </div>
          </header>

          <section class="mx-auto w-full max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14" aria-labelledby="titulo-catalogo">
            <h2 id="titulo-catalogo" class="scroll-mt-24 px-0 font-medieval text-xl font-bold text-candlelight-gold sm:px-8 sm:text-2xl">Produtos</h2>

            @if (erroCatalogo()) {
              <div class="mt-6 sm:px-8" role="alert">
                <p class="text-scroll-beige/80">Os produtos não carregaram.</p>
                <button type="button" class="botao-claro mt-4" (click)="tentarDeNovo()">Tentar de novo</button>
              </div>
            } @else if (catalogo(); as pagina) {
              @if (pagina.content.length) {
                <ul class="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 sm:px-8 md:grid-cols-3" [class.opacity-60]="trocandoPagina()">
                  @for (produto of pagina.content; track produto.id) {
                    <li class="min-w-0">
                      <a [routerLink]="['/artesao', loja()?.dominio ?? endereco(), 'produto', produto.slug]" class="carta">
                        <div class="relative aspect-[4/3] overflow-hidden bg-midnight-brown/15">
                          @if (produto.urlCapa) {
                            @if (produto.ajusteCapa === 'INTEIRA') {
                              <img [src]="produto.urlCapa" alt="" loading="lazy" decoding="async" class="absolute inset-0 h-full w-full scale-110 object-cover blur-md brightness-75" />
                              <img [src]="produto.urlCapa" alt="" loading="lazy" decoding="async" class="relative h-full w-full object-contain" />
                            } @else {
                              <img [src]="produto.urlCapa" alt="" loading="lazy" decoding="async" class="h-full w-full object-cover" [style.object-position]="posicao(produto.posicaoCapa)" />
                            }
                          }
                        </div>
                        <div class="flex flex-1 flex-col p-3 sm:p-4">
                          <h3 class="line-clamp-2 break-words text-sm font-semibold leading-snug sm:text-base">{{ produto.nome }}</h3>
                          <p class="mt-1 line-clamp-2 break-words text-xs leading-relaxed text-midnight-brown/75 sm:text-sm">
                            @if (produto.nomeCategoria) { <span class="block">{{ produto.nomeCategoria }}</span> }
                            @if (produto.sistemasCompativeis.length) { <span class="block truncate" [title]="produto.sistemasCompativeis.join(', ')">{{ produto.sistemasCompativeis.join(', ') }}</span> }
                          </p>
                          <p class="mt-auto pt-3 text-base font-bold tabular-nums text-tavern-wood sm:text-lg">{{ preco(produto) }}</p>
                        </div>
                      </a>
                    </li>
                  }
                </ul>

                @if (pagina.totalPages > 1) {
                  <nav class="mt-10 flex items-center justify-center gap-4" aria-label="Páginas do catálogo">
                    @if (pagina.page > 0) {
                      <a [routerLink]="[]" [queryParams]="{ pagina: pagina.page > 1 ? pagina.page : null }" queryParamsHandling="merge" rel="prev" class="botao-pagina">Anterior</a>
                    }
                    <p class="text-sm tabular-nums text-scroll-beige/80" aria-live="polite">Página {{ pagina.page + 1 }} de {{ pagina.totalPages }}</p>
                    @if (pagina.page + 1 < pagina.totalPages) {
                      <a [routerLink]="[]" [queryParams]="{ pagina: pagina.page + 2 }" queryParamsHandling="merge" rel="next" class="botao-pagina">Próxima</a>
                    }
                  </nav>
                }
              } @else {
                <div class="estante-vazia mt-6 sm:mx-8">
                  @switch (estanteDoDono()) {
                    @case ('sem-produtos') {
                      <p class="font-medium text-scroll-beige">Sua loja já está no ar. Falta o primeiro produto.</p>
                      <p class="mt-1 text-sm text-scroll-beige/75">Para começar, basta o título.</p>
                      <a routerLink="/conta/loja/produtos/novo" class="botao-claro mt-5">Cadastrar meu primeiro produto</a>
                    }
                    @case ('so-rascunhos') {
                      <p class="font-medium text-scroll-beige">Nenhum produto publicado ainda.</p>
                      <p class="mt-1 text-sm text-scroll-beige/75">Só os produtos publicados aparecem aqui para quem visita a loja.</p>
                      <a routerLink="/conta/loja/produtos" class="botao-claro mt-5">Ver meus produtos</a>
                    }
                    @default {
                      <p class="font-medium text-scroll-beige">Em breve</p>
                      <p class="mt-1 text-sm text-scroll-beige/75">Esta loja ainda não publicou produtos.</p>
                    }
                  }
                </div>
              }
            } @else {
              <ul class="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:px-8 md:grid-cols-3" aria-hidden="true">
                @for (i of [1, 2, 3]; track i) {
                  <li class="espera aspect-[4/5] rounded-lg" [class.hidden]="i === 3" [class.md:block]="i === 3"></li>
                }
              </ul>
            }
          </section>
        }
      </main>

      <app-rodape />
    </div>
  `,
  styles: [`
    :host { display: block; }

    /* Sem banner: as mesmas tabuas de madeira da Minha loja. */
    .tabuas {
      background:
        repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.14) 0 2px, transparent 2px 22%),
        linear-gradient(180deg, #7a5230, #4b2e19);
    }

    .espera {
      background: rgba(233, 215, 184, 0.12);
      animation: pulsar 1.6s ease-in-out infinite;
    }

    @keyframes pulsar { 50% { opacity: 0.5; } }

    .link-rede {
      display: flex;
      height: 44px;
      width: 44px;
      align-items: center;
      justify-content: center;
      border-radius: 0.6rem;
      color: rgba(233, 215, 184, 0.85);
      transition: color 150ms ease, background-color 150ms ease;
    }

    .link-rede:hover { background: rgba(255, 211, 106, 0.12); color: #ffd36a; }

    .texto-acao {
      min-height: 44px;
      font-size: 0.9rem;
      font-weight: 600;
      color: #ffd36a;
    }

    .texto-acao:hover { text-decoration: underline; text-underline-offset: 3px; }

    /* Carta de pergaminho: cantos quase retos e a base em latao, como etiqueta presa na prateleira. */
    .carta {
      display: flex;
      height: 100%;
      flex-direction: column;
      overflow: hidden;
      border-radius: 0.4rem;
      border-bottom: 4px solid #c58b3d;
      background: #f4ebdc;
      color: #1c0f0a;
      transition: border-color 150ms ease, background-color 150ms ease;
    }

    .carta:hover { border-bottom-color: #ffd36a; background: #fbf5ea; }

    .botao-claro,
    .botao-pagina {
      display: inline-flex;
      min-height: 44px;
      align-items: center;
      justify-content: center;
      border-radius: 0.5rem;
      padding: 0.5rem 1.25rem;
      font-size: 0.9rem;
      font-weight: 600;
      transition: background-color 150ms ease;
    }

    .botao-claro { background: #ffd36a; color: #4b2e19; }
    .botao-claro:hover { background: #ffb347; }
    .botao-pagina { border: 1px solid rgba(255, 211, 106, 0.6); color: #ffd36a; }
    .botao-pagina:hover { background: rgba(255, 211, 106, 0.12); }

    .carta:focus-visible,
    .link-rede:focus-visible,
    .texto-acao:focus-visible,
    .botao-claro:focus-visible,
    .botao-pagina:focus-visible {
      outline: 2px solid #ffd36a;
      outline-offset: 3px;
    }

    .estante-vazia {
      border-bottom: 4px solid #c58b3d;
      padding: 2.5rem 1rem;
      text-align: center;
    }

    /* Placa de loja sem nome, pendurada por duas correntes. */
    .placa-vazia {
      position: relative;
      margin-top: 2.5rem;
      height: 4.5rem;
      width: 11rem;
      border: 3px solid #c58b3d;
      border-radius: 0.4rem;
      background:
        repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.18) 0 2px, transparent 2px 25%),
        #6b4426;
    }

    .placa-vazia::before,
    .placa-vazia::after {
      content: '';
      position: absolute;
      bottom: 100%;
      height: 2.5rem;
      border-left: 3px dotted #c58b3d;
    }

    .placa-vazia::before { left: 1.5rem; }
    .placa-vazia::after { right: 1.5rem; }

    @media (prefers-reduced-motion: reduce) {
      .espera { animation: none; }
      .carta, .link-rede, .botao-claro, .botao-pagina { transition: none; }
    }
  `]
})
export class PaginaLojaComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private titulo = inject(Title);
  private lojaPublica = inject(LojaPublicaService);
  private gestaoProduto = inject(GestaoProdutoService);

  readonly posicao = objectPosition;

  situacao = signal<'carregando' | 'pronta' | 'nao-encontrada' | 'erro'>('carregando');
  endereco = signal('');
  loja = signal<LojaResponse | null>(null);
  catalogo = signal<PaginaCatalogo | null>(null);
  erroCatalogo = signal(false);
  trocandoPagina = signal(false);
  estanteDoDono = signal<EstanteDoDono>(null);
  descricaoAberta = signal(false);
  avisoLink = signal<'copiado' | 'falhou' | null>(null);

  links = computed(() => (this.loja() ? linksOrdenados(this.loja()!) : []));
  inicial = computed(() => (this.loja()?.nome ?? '').trim().charAt(0).toUpperCase() || '?');
  descricaoLonga = computed(() => {
    const descricao = this.loja()?.descricao ?? '';
    return descricao.length > 320 || descricao.split('\n').length > 4;
  });

  private recarregar = new Subject<void>();

  constructor() {
    // O titulo inicial pode ja ser o da loja (edge function), entao volta ao do site, nao ao anterior.
    inject(DestroyRef).onDestroy(() => this.titulo.setTitle('DTavern'));

    const endereco$ = this.route.paramMap.pipe(map(p => p.get('endereco') ?? ''), distinctUntilChanged());
    const pagina$ = this.route.queryParamMap.pipe(map(p => lerPagina(p.get('pagina'))), distinctUntilChanged());

    // Trocar de loja recarrega tudo; trocar de pagina busca so os produtos.
    this.recarregar.pipe(
      startWith(undefined),
      switchMap(() => endereco$.pipe(
        tap(endereco => this.limpar(endereco)),
        switchMap(endereco => combineLatest([
          this.carregarLoja(endereco).pipe(startWith(null)),
          pagina$.pipe(switchMap(pagina => this.carregarProdutos(endereco, pagina))),
        ]))
      )),
      takeUntilDestroyed()
    ).subscribe();
  }

  tentarDeNovo() {
    this.recarregar.next();
  }

  linkDaLoja(): string {
    return urlPublicaLoja(this.loja()?.dominio ?? this.endereco());
  }

  async copiarLink() {
    this.avisoLink.set(null);
    this.avisoLink.set(await copiarTexto(this.linkDaLoja()) ? 'copiado' : 'falhou');
  }

  preco(produto: ProdutoVitrine): string {
    return produto.preco === 0 ? 'Grátis' : formatarPreco(produto.preco);
  }

  private limpar(endereco: string) {
    this.endereco.set(endereco);
    this.situacao.set('carregando');
    this.loja.set(null);
    this.catalogo.set(null);
    this.erroCatalogo.set(false);
    this.estanteDoDono.set(null);
    this.descricaoAberta.set(false);
    this.avisoLink.set(null);
  }

  private carregarLoja(endereco: string): Observable<unknown> {
    return this.lojaPublica.buscar(endereco).pipe(
      tap(loja => {
        this.loja.set(loja);
        this.situacao.set('pronta');
        this.titulo.setTitle(`${loja.nome} | DTavern`);
      }),
      catchError((erro: HttpErrorResponse) => {
        const inexistente = erro.status === 404;
        this.situacao.set(inexistente ? 'nao-encontrada' : 'erro');
        this.titulo.setTitle(inexistente ? 'Loja não encontrada | DTavern' : 'DTavern');
        return EMPTY;
      })
    );
  }

  private carregarProdutos(endereco: string, pagina: number): Observable<unknown> {
    const trocando = this.catalogo() !== null;
    this.trocandoPagina.set(trocando);
    this.erroCatalogo.set(false);
    return this.lojaPublica.listarProdutos(endereco, pagina).pipe(
      switchMap(resultado => {
        // ?pagina= alem do fim (link antigo): leva para a ultima pagina que existe.
        if (!resultado.content.length && resultado.totalElements > 0) {
          this.router.navigate([], {
            queryParams: { pagina: resultado.totalPages > 1 ? resultado.totalPages : null },
            queryParamsHandling: 'merge',
            replaceUrl: true,
          });
          return EMPTY;
        }
        this.catalogo.set(resultado);
        if (trocando) {
          document.getElementById('titulo-catalogo')?.scrollIntoView();
        }
        return resultado.content.length ? EMPTY : this.conferirDono(endereco);
      }),
      catchError(() => {
        this.erroCatalogo.set(true);
        return EMPTY;
      }),
      finalize(() => this.trocandoPagina.set(false))
    );
  }

  /** Catalogo vazio: se quem olha e o dono, mostra o proximo passo em vez de "Em breve". */
  private conferirDono(endereco: string): Observable<unknown> {
    return this.lojaPublica.minhaLojaOuNull().pipe(
      switchMap(minha => minha?.dominio === endereco
        ? this.gestaoProduto.listarDaLoja(endereco).pipe(
            tap(produtos => this.estanteDoDono.set(produtos.length ? 'so-rascunhos' : 'sem-produtos')),
            catchError(() => EMPTY)
          )
        : EMPTY)
    );
  }
}
