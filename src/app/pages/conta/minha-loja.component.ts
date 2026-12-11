import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MeResponseLoja } from '../../models/auth.model';
import { DESCRICAO_LOJA_MAXIMA, DOMINIO_MAXIMO, enderecoValido, NOME_LOJA_MAXIMO } from '../../models/dominio-loja';
import {
  IMAGEM_LOJA_TIPOS_ACEITOS,
  LINKS_SOCIAIS,
  LinkSocial,
  limitarPosicao,
  moverPosicao,
  objectPosition,
  POSICAO_CENTRO,
  PosicaoImagem,
  SOBRA_MINIMA_PX,
  sobraDoEnquadramento,
  TipoImagemLoja,
  TipoLinkSocial,
  validarImagemLoja,
  validarLinkSocial
} from '../../models/identidade-loja';
import { ArtesaoService } from '../../services/artesao.service';
import { GestaoProdutoService } from '../../services/gestao-produto.service';
import { formatarPreco, ProdutoGestao, ROTULO_STATUS } from '../../models/produto-gestao';

@Component({
  selector: 'app-minha-loja',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="mb-6 flex flex-col items-center">
      <h1 class="mb-1 text-2xl font-medieval font-bold text-scroll-beige md:text-3xl">Minha loja</h1>
      <p class="text-xs text-scroll-beige/70 md:text-sm">Visualize e gerencie as informações da sua loja</p>
    </div>

    @if (!carregando() && !loja()) {
      <section class="card-padrao rounded-xl p-5 sm:p-6">
        <p class="mb-4 text-sm text-midnight-brown/80">Você não tem nenhuma loja.</p>
        <button
          type="button"
          (click)="criarMinhaLoja()"
          class="min-h-[44px] rounded-lg bg-candlelight-gold px-6 py-2 font-semibold text-tavern-wood"
        >
          Criar minha loja
        </button>
      </section>
    } @else {
      <div class="mx-auto flex max-w-3xl flex-col gap-16">
        @if (erroGeral()) {
          <p class="text-sm text-red-300">{{ erroGeral() }}</p>
        }

        @if (avisoCriada()) {
          <div class="card-padrao rounded-xl border-l-4 border-candlelight-gold p-4 sm:p-5" role="status">
            <p class="font-semibold text-midnight-brown">Sua loja foi criada!</p>
            <p class="mt-1 text-sm text-midnight-brown/80">
              Complete a página da loja com um banner e as suas redes sociais, logo abaixo.
            </p>
            @if (avisoLogoFalhou()) {
              <p class="mt-2 text-sm text-red-800">Não foi possível enviar a logo. Tente de novo em Identidade visual.</p>
            }
          </div>
        }

        @if (!carregando() && loja()!.ativo) {
          <section aria-labelledby="titulo-produtos">
            <div class="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-brass-accent/50 pb-2">
              <h2 id="titulo-produtos" class="text-xl font-medieval font-bold tracking-wide text-scroll-beige">Produtos</h2>
              <a routerLink="/conta/loja/produtos/novo" class="inline-flex min-h-[44px] items-center rounded-lg bg-candlelight-gold px-4 py-2 text-sm font-semibold text-tavern-wood hover:bg-warm-amber">
                Novo produto
              </a>
            </div>
            <div class="card-padrao rounded-xl p-2 sm:p-3">
              @if (carregandoProdutos()) {
                <p class="p-3 text-sm text-midnight-brown/70">Carregando produtos...</p>
              } @else if (erroProdutos()) {
                <p class="p-3 text-sm text-red-800">{{ erroProdutos() }}</p>
              } @else if (!produtos().length) {
                <p class="p-3 text-sm text-midnight-brown/80">Nenhum produto ainda. Comece pelo título e complete o resto quando quiser.</p>
              } @else {
                <ul class="divide-y divide-brass-accent/30">
                  @for (produto of produtos(); track produto.id) {
                    <li>
                      <a [routerLink]="['/conta/loja/produtos', produto.id, 'editar']"
                         class="flex min-h-[64px] items-center gap-3 rounded-lg p-3 hover:bg-white/50 focus-visible:bg-white/50">
                        <div class="relative h-12 w-16 shrink-0 overflow-hidden rounded-md border border-brass-accent/40 bg-midnight-brown/10">
                          @if (produto.capa?.url) {
                            @if (produto.ajusteCapa === 'INTEIRA') {
                              <img [src]="produto.capa!.url" alt="" class="absolute inset-0 h-full w-full scale-110 object-cover blur-sm brightness-75" />
                              <img [src]="produto.capa!.url" alt="" class="relative h-full w-full object-contain" />
                            } @else {
                              <img [src]="produto.capa!.url" alt="" class="h-full w-full object-cover" [style.object-position]="posicaoDe(produto)" />
                            }
                          }
                        </div>
                        <div class="min-w-0 flex-1">
                          <p class="truncate font-semibold text-midnight-brown">{{ produto.nome }}</p>
                          <p class="text-xs text-midnight-brown/70">
                            {{ rotuloStatus[produto.status] }}
                            @if (produto.pendenciasPublicacao.length) {
                              · falta {{ produto.pendenciasPublicacao.length }} {{ produto.pendenciasPublicacao.length === 1 ? 'item' : 'itens' }} para publicar
                            }
                          </p>
                        </div>
                        <span class="shrink-0 text-sm text-midnight-brown/80">{{ precoDe(produto.preco) }}</span>
                      </a>
                    </li>
                  }
                </ul>
              }
            </div>
          </section>
        }

        <section>
          <h2 class="mb-4 border-b border-brass-accent/50 pb-2 text-xl font-medieval font-bold tracking-wide text-scroll-beige">Dados da loja</h2>
          <form (ngSubmit)="salvar()" class="card-padrao space-y-4 rounded-xl p-5 sm:p-6" [attr.aria-busy]="carregando()">
            @if (!carregando() && !loja()!.ativo) {
              <p class="text-sm text-midnight-brown/80">Esta loja está desativada.</p>
            }
            <div>
              <label class="mb-2 block text-sm text-midnight-brown" for="nomeLoja">Nome da loja</label>
              <input id="nomeLoja" name="nomeLoja" type="text" [attr.maxlength]="nomeMaximo" [ngModel]="nome" (ngModelChange)="nome = $event; limparAvisos()" [readonly]="carregando()" [class.campo-skeleton]="carregando()" class="w-full rounded-lg border border-brass-accent/50 bg-white/60 px-4 py-2 text-midnight-brown" />
            </div>
            <div>
              <label class="mb-2 block text-sm text-midnight-brown" for="enderecoLoja">Endereço</label>
              <input id="enderecoLoja" name="enderecoLoja" type="text" [attr.maxlength]="dominioMaximo" [ngModel]="dominio" (ngModelChange)="aoMudarEndereco($event)" [readonly]="carregando()" [class.campo-skeleton]="carregando()" autocapitalize="none" spellcheck="false" class="w-full rounded-lg border border-brass-accent/50 bg-white/60 px-4 py-2 text-midnight-brown" />
              <p class="mt-1 text-xs text-midnight-brown/70">De 1 a 150 caracteres, só com letras minúsculas, números e hífen. Não pode começar nem terminar com hífen. O espaço vira hífen.</p>
              @if (!carregando() && dominio !== dominioOriginalPublico()) {
                <p class="mt-2 text-sm text-midnight-brown">Ao trocar o endereço, links antigos da sua loja que você já divulgou deixam de funcionar.</p>
              }
              @if (!carregando() && dominio && !enderecoValido(dominio)) {
                <p class="mt-2 text-sm text-red-800">Use só letras minúsculas, números e hífens, sem hífen no início ou no fim.</p>
              }
            </div>
            <div>
              <label class="mb-2 block text-sm text-midnight-brown" for="descricaoLoja">Descrição</label>
              <textarea id="descricaoLoja" name="descricaoLoja" rows="5" [attr.maxlength]="descricaoMaxima" [ngModel]="descricao" (ngModelChange)="descricao = $event; limparAvisos()" [readonly]="carregando()" [class.campo-skeleton]="carregando()" class="w-full resize-y rounded-lg border border-brass-accent/50 bg-white/60 px-4 py-2 text-midnight-brown"></textarea>
            </div>
            <div>
              <label class="mb-2 block text-sm text-midnight-brown" for="dataCriacaoLoja">Data de criação da loja</label>
              <input id="dataCriacaoLoja" type="text" [value]="dataCriacao" disabled [class.campo-skeleton]="carregando()" class="w-full rounded-lg border border-brass-accent/40 bg-midnight-brown/5 px-4 py-2 text-midnight-brown/60" />
            </div>
            @if (mensagemDados()) {
              <p class="text-sm text-especialidade-tag">{{ mensagemDados() }}</p>
            }
            @if (erroDados()) {
              <p class="text-sm text-red-800">{{ erroDados() }}</p>
            }
            <button type="submit" [disabled]="carregando() || salvando() || !dadosAlterados()" class="min-h-[44px] rounded-lg bg-tavern-wood px-6 py-2 font-semibold text-candlelight-gold transition-all duration-200 enabled:cursor-pointer enabled:shadow-sm enabled:hover:-translate-y-0.5 enabled:hover:bg-midnight-brown enabled:hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50">
              {{ salvando() ? 'Salvando...' : 'Salvar alterações' }}
            </button>
          </form>
        </section>

        <section>
          <h2 class="mb-4 border-b border-brass-accent/50 pb-2 text-xl font-medieval font-bold tracking-wide text-scroll-beige">Identidade visual</h2>
          <div class="card-padrao space-y-6 rounded-xl p-5 sm:p-6">
            @for (tipo of tiposImagem; track tipo) {
              <div>
                <span class="mb-2 block text-sm font-semibold text-midnight-brown">{{ tipo === 'logo' ? 'Logo' : 'Banner' }}</span>
                <div
                  #quadro
                  [id]="'quadro-' + tipo"
                  class="quadro-imagem relative overflow-hidden rounded-lg border border-brass-accent/50 bg-midnight-brown/10"
                  [class]="tipo === 'logo' ? 'mx-auto h-56 w-56' : 'aspect-[3/1] w-full'"
                  [class.campo-skeleton]="carregando()"
                  [class.quadro-reposicionando]="reposicionando() === tipo"
                  [class.quadro-ocupado]="enviandoImagem() === tipo || removendoImagem() === tipo"
                  [attr.tabindex]="reposicionando() === tipo ? 0 : null"
                  [attr.role]="reposicionando() === tipo ? 'group' : null"
                  [attr.aria-label]="reposicionando() === tipo ? 'Arraste a imagem ou use as setas do teclado para ajustar o enquadramento' : null"
                  (pointerdown)="iniciarArraste(tipo, $event, quadro)"
                  (pointermove)="arrastar($event)"
                  (pointerup)="terminarArraste($event)"
                  (pointercancel)="terminarArraste($event)"
                  (keydown)="moverComTeclado(tipo, $event, quadro)"
                >
                  @if (urlImagem(tipo)) {
                    <img
                      [src]="urlImagem(tipo)"
                      [alt]="tipo === 'logo' ? 'Logo da loja' : 'Banner da loja'"
                      draggable="false"
                      class="h-full w-full select-none object-cover"
                      [style.object-position]="objectPositionDe(tipo)"
                    />
                    @if (reposicionando() === tipo) {
                      <span class="pointer-events-none absolute inset-0 m-auto h-max w-max max-w-[85%] rounded-md bg-black/60 px-3 py-1.5 text-center text-xs text-white">
                        {{ semSobra() ? 'A imagem já aparece inteira' : 'Arraste para ajustar' }}
                      </span>
                    }

                    <!-- Opcoes dentro da imagem, no canto superior direito (como a capa do Notion) -->
                    <div
                      class="barra-imagem absolute top-2 flex items-stretch divide-x divide-white/20 overflow-hidden rounded-md bg-black/60 text-xs text-white shadow-md backdrop-blur-sm"
                      [class]="tipo === 'logo' ? 'barra-logo' : 'right-2'"
                      (pointerdown)="$event.stopPropagation()"
                      (keydown)="$event.stopPropagation()"
                    >
                      @if (reposicionando() === tipo) {
                        <button type="button" class="opcao-imagem" (click)="salvarPosicao(tipo)" [disabled]="salvandoPosicao()">
                          {{ salvandoPosicao() ? 'Salvando...' : 'Salvar posição' }}
                        </button>
                        <button type="button" class="opcao-imagem" (click)="cancelarReposicao()" [disabled]="salvandoPosicao()">Cancelar</button>
                      } @else {
                        <label
                          [attr.for]="'arquivo-' + tipo"
                          class="opcao-imagem"
                          [class.cursor-pointer]="!imagemOcupada()"
                          [class.opcao-desativada]="carregando() || imagemOcupada()"
                        >
                          {{ enviandoImagem() === tipo ? 'Enviando...' : 'Trocar' }}
                        </label>
                        <button type="button" class="opcao-imagem" (click)="iniciarReposicao(tipo, quadro)" [disabled]="imagemOcupada()">Reposicionar</button>
                        <button type="button" class="opcao-imagem" (click)="removerImagem(tipo)" [disabled]="imagemOcupada()">
                          {{ removendoImagem() === tipo ? 'Removendo...' : 'Remover' }}
                        </button>
                      }
                    </div>
                  } @else if (!carregando()) {
                    <div class="flex h-full flex-col items-center justify-center gap-3 px-2 text-center">
                      <span class="text-sm text-midnight-brown/60">{{ tipo === 'logo' ? 'Sem logo' : 'Sem banner' }}</span>
                      <label
                        [attr.for]="'arquivo-' + tipo"
                        class="inline-flex min-h-[40px] items-center rounded-lg bg-tavern-wood px-4 py-2 text-sm font-semibold text-candlelight-gold"
                        [class.cursor-pointer]="!imagemOcupada()"
                        [class.opacity-50]="imagemOcupada()"
                        [class.pointer-events-none]="imagemOcupada()"
                      >
                        {{ enviandoImagem() === tipo ? 'Enviando...' : (tipo === 'logo' ? 'Enviar logo' : 'Enviar banner') }}
                      </label>
                    </div>
                  }
                </div>
                <input [id]="'arquivo-' + tipo" type="file" class="sr-only" [accept]="tiposAceitos" [disabled]="carregando() || imagemOcupada()" (change)="aoEscolherImagem(tipo, $event)" />
                <p class="mt-2 text-xs text-midnight-brown/70" [class.text-center]="tipo === 'logo'">
                  {{ tipo === 'logo' ? 'Quadrada, de preferência 400×400 px ou maior.' : 'Formato 3:1, de preferência 1500×500 px.' }}
                  JPG, PNG ou WebP, até 5 MB.
                </p>
                @if (erroImagem()[tipo]) {
                  <p class="mt-2 text-sm text-red-800" [class.text-center]="tipo === 'logo'">{{ erroImagem()[tipo] }}</p>
                }
              </div>
            }
          </div>
        </section>

        <section>
          <h2 class="mb-4 border-b border-brass-accent/50 pb-2 text-xl font-medieval font-bold tracking-wide text-scroll-beige">Redes sociais</h2>
          <form (ngSubmit)="salvarLinks()" class="card-padrao space-y-4 rounded-xl p-5 sm:p-6">
            <p class="text-sm text-midnight-brown/80">Cole o endereço completo, começando com https://. Deixe em branco o que não usar.</p>
            @for (definicao of definicoesLinks; track definicao.tipo) {
              <div>
                <label class="mb-2 block text-sm text-midnight-brown" [attr.for]="'link-' + definicao.tipo">{{ definicao.rotulo }}</label>
                <input
                  [id]="'link-' + definicao.tipo"
                  [name]="'link-' + definicao.tipo"
                  type="url"
                  inputmode="url"
                  autocapitalize="none"
                  spellcheck="false"
                  maxlength="500"
                  [placeholder]="definicao.exemplo"
                  [ngModel]="links[definicao.tipo]"
                  (ngModelChange)="links[definicao.tipo] = $event; limparAvisosLinks()"
                  [readonly]="carregando()"
                  [class.campo-skeleton]="carregando()"
                  class="w-full rounded-lg border border-brass-accent/50 bg-white/60 px-4 py-2 text-midnight-brown"
                />
                @if (!carregando() && erroDoLink(definicao.tipo)) {
                  <p class="mt-1 text-sm text-red-800">{{ erroDoLink(definicao.tipo) }}</p>
                }
              </div>
            }
            @if (mensagemLinks()) {
              <p class="text-sm text-especialidade-tag">{{ mensagemLinks() }}</p>
            }
            @if (erroLinks()) {
              <p class="text-sm text-red-800">{{ erroLinks() }}</p>
            }
            <button type="submit" [disabled]="carregando() || salvandoLinks() || !linksAlterados() || temErroNosLinks()" class="min-h-[44px] rounded-lg bg-tavern-wood px-6 py-2 font-semibold text-candlelight-gold transition-all duration-200 enabled:cursor-pointer enabled:shadow-sm enabled:hover:-translate-y-0.5 enabled:hover:bg-midnight-brown enabled:hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50">
              {{ salvandoLinks() ? 'Salvando...' : 'Salvar redes sociais' }}
            </button>
          </form>
        </section>

        <section>
          <h2 class="mb-4 border-b border-brass-accent/50 pb-2 text-xl font-medieval font-bold tracking-wide text-scroll-beige">Segurança da loja</h2>
          <div class="card-padrao rounded-xl p-5 sm:p-6">
            @if (carregando() || loja()!.ativo) {
              <p class="mb-4 text-sm text-midnight-brown/80">Sem vendas, a loja e os produtos são apagados. Se houver pelo menos uma venda, mesmo gratuita, a loja é desativada e os pedidos permanecem.</p>
              <button
                type="button"
                (click)="abrirExclusao()"
                [disabled]="carregando() || excluindo()"
                class="min-h-[44px] rounded-lg bg-red-600 px-6 py-2 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Excluir loja
              </button>
            } @else {
              <p class="text-sm text-midnight-brown/80">A loja já foi desativada. Os pedidos permanecem.</p>
            }
          </div>
        </section>
      </div>
    }

    @if (modalExclusao()) {
      <div class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" (click)="fecharExclusao()">
        <div class="max-h-[90svh] w-full max-w-md overflow-y-auto card-padrao rounded-xl p-5 sm:p-6" (click)="$event.stopPropagation()">
          <h3 class="mb-4 text-lg font-semibold text-midnight-brown">Excluir loja</h3>
          <p class="mb-4 text-sm text-midnight-brown/80">
            Se a loja não tiver vendas, ela e os produtos serão apagados.
            Se houver pelo menos uma venda, mesmo gratuita, a loja e os produtos deixam de ficar ativos e os pedidos permanecem.
            Sua conta continua.
          </p>
          @if (erroExclusao()) {
            <p class="mb-4 text-sm text-red-800">{{ erroExclusao() }}</p>
          }
          <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" (click)="fecharExclusao()" class="rounded-lg border border-brass-accent/60 px-6 py-2 text-midnight-brown">Não</button>
            <button type="button" (click)="confirmarExclusao()" [disabled]="excluindo()" class="rounded-lg bg-red-600 px-6 py-2 font-semibold text-white disabled:opacity-50">
              {{ excluindo() ? 'Excluindo...' : 'Sim, excluir' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .campo-skeleton {
      color: transparent;
      caret-color: transparent;
      pointer-events: none;
      background: linear-gradient(90deg, rgba(28, 15, 10, 0.08) 25%, rgba(255, 255, 255, 0.85) 37%, rgba(28, 15, 10, 0.08) 63%);
      background-size: 400% 100%;
      animation: campo-skeleton 1.4s ease infinite;
    }

    .barra-imagem {
      transition: opacity 150ms ease;
    }

    /* Com mouse, as opcoes aparecem ao passar sobre a imagem (ou com foco pelo teclado);
       no toque nao ha hover, entao ficam sempre visiveis. */
    @media (hover: hover) {
      .quadro-imagem .barra-imagem {
        opacity: 0;
      }

      .quadro-imagem:hover .barra-imagem,
      .quadro-imagem:focus-within .barra-imagem,
      .quadro-reposicionando .barra-imagem,
      .quadro-ocupado .barra-imagem {
        opacity: 1;
      }
    }

    /* Na logo (quadrada) a barra fica centralizada no topo, para caber inteira. */
    .barra-logo {
      left: 50%;
      transform: translateX(-50%);
    }

    .barra-logo .opcao-imagem {
      padding: 0 0.5rem;
    }

    .opcao-imagem {
      display: inline-flex;
      align-items: center;
      min-height: 32px;
      padding: 0 0.625rem;
      white-space: nowrap;
    }

    .opcao-imagem:hover:not(:disabled):not(.opcao-desativada) {
      background: rgba(255, 255, 255, 0.15);
    }

    .opcao-imagem:focus-visible {
      outline: 2px solid #FFD36A;
      outline-offset: -2px;
    }

    .opcao-imagem:disabled,
    .opcao-desativada {
      opacity: 0.5;
      pointer-events: none;
    }

    .quadro-reposicionando {
      cursor: grab;
      touch-action: none;
      outline: 2px dashed #C58B3D;
      outline-offset: 2px;
    }

    .quadro-reposicionando:active {
      cursor: grabbing;
    }

    .quadro-reposicionando:focus-visible {
      outline-style: solid;
    }

    .campo-skeleton:disabled {
      opacity: 1;
      -webkit-text-fill-color: transparent;
    }

    @keyframes campo-skeleton {
      0% { background-position: 100% 0; }
      100% { background-position: 0 0; }
    }

    @media (prefers-reduced-motion: reduce) {
      .campo-skeleton {
        animation: none;
        background: rgba(28, 15, 10, 0.08);
      }
    }
  `]
})
export class MinhaLojaComponent implements OnInit {
  private artesaoService = inject(ArtesaoService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly nomeMaximo = NOME_LOJA_MAXIMO;
  readonly dominioMaximo = DOMINIO_MAXIMO;
  readonly descricaoMaxima = DESCRICAO_LOJA_MAXIMA;
  readonly enderecoValido = enderecoValido;
  readonly tiposAceitos = IMAGEM_LOJA_TIPOS_ACEITOS;
  readonly tiposImagem: TipoImagemLoja[] = ['logo', 'banner'];
  readonly definicoesLinks = LINKS_SOCIAIS;

  carregando = signal(true);
  salvando = signal(false);
  excluindo = signal(false);
  modalExclusao = signal(false);
  loja = signal<MeResponseLoja | null>(null);
  erroGeral = signal('');
  erroExclusao = signal('');
  mensagemDados = signal('');
  erroDados = signal('');
  avisoCriada = signal(false);
  avisoLogoFalhou = signal(false);
  enviandoImagem = signal<TipoImagemLoja | null>(null);
  removendoImagem = signal<TipoImagemLoja | null>(null);
  erroImagem = signal<Partial<Record<TipoImagemLoja, string>>>({});
  salvandoLinks = signal(false);
  mensagemLinks = signal('');
  erroLinks = signal('');
  dominioOriginalPublico = signal('');
  reposicionando = signal<TipoImagemLoja | null>(null);
  rascunhoPosicao = signal<PosicaoImagem>(POSICAO_CENTRO);
  salvandoPosicao = signal(false);
  semSobra = signal(false);
  private arraste: {
    pointerId: number;
    inicioX: number;
    inicioY: number;
    posicaoInicial: PosicaoImagem;
    sobra: { x: number; y: number };
  } | null = null;

  readonly rotuloStatus = ROTULO_STATUS;
  produtos = signal<ProdutoGestao[]>([]);
  carregandoProdutos = signal(false);
  erroProdutos = signal('');
  private gestaoProduto = inject(GestaoProdutoService);

  links: Record<TipoLinkSocial, string> = linksVazios();
  private linksOriginais: Record<TipoLinkSocial, string> = linksVazios();

  nome = '';
  dominio = '';
  descricao = '';
  dataCriacao = '';
  private nomeOriginal = '';
  private dominioOriginal = '';
  private descricaoOriginal = '';

  ngOnInit() {
    const params = this.route.snapshot.queryParamMap;
    this.avisoCriada.set(params.has('criada'));
    this.avisoLogoFalhou.set(params.get('logo') === 'falhou');
    this.carregar();
  }

  urlImagem(tipo: TipoImagemLoja): string | null {
    const loja = this.loja();
    return (tipo === 'logo' ? loja?.urlLogo : loja?.urlBanner) ?? null;
  }

  imagemOcupada(): boolean {
    return this.enviandoImagem() !== null || this.removendoImagem() !== null || this.reposicionando() !== null;
  }

  posicaoSalva(tipo: TipoImagemLoja): PosicaoImagem {
    const loja = this.loja();
    return (tipo === 'logo' ? loja?.posicaoLogo : loja?.posicaoBanner) ?? POSICAO_CENTRO;
  }

  /** Enquanto reposiciona, mostra o rascunho; fora disso, a posicao salva. */
  objectPositionDe(tipo: TipoImagemLoja): string {
    return objectPosition(this.reposicionando() === tipo ? this.rascunhoPosicao() : this.posicaoSalva(tipo));
  }

  iniciarReposicao(tipo: TipoImagemLoja, quadro: HTMLElement) {
    if (this.imagemOcupada() || !this.urlImagem(tipo)) {
      return;
    }
    this.definirErroImagem(tipo, '');
    this.rascunhoPosicao.set({ ...this.posicaoSalva(tipo) });
    this.reposicionando.set(tipo);
    const sobra = this.sobraDe(quadro);
    this.semSobra.set(sobra.x < SOBRA_MINIMA_PX && sobra.y < SOBRA_MINIMA_PX);
    setTimeout(() => quadro.focus());
  }

  cancelarReposicao() {
    if (this.salvandoPosicao()) {
      return;
    }
    this.arraste = null;
    this.reposicionando.set(null);
  }

  salvarPosicao(tipo: TipoImagemLoja) {
    if (this.salvandoPosicao() || this.reposicionando() !== tipo) {
      return;
    }
    const posicao = this.rascunhoPosicao();
    const salva = this.posicaoSalva(tipo);
    if (posicao.x === salva.x && posicao.y === salva.y) {
      this.reposicionando.set(null);
      return;
    }
    this.salvandoPosicao.set(true);
    this.artesaoService.reposicionarImagemLoja(tipo, posicao).subscribe({
      next: (loja) => {
        this.atualizarImagens(loja);
        this.salvandoPosicao.set(false);
        this.reposicionando.set(null);
      },
      error: (erro: HttpErrorResponse) => {
        this.salvandoPosicao.set(false);
        this.definirErroImagem(tipo, erro.error?.mensagem || 'Não foi possível salvar a posição.');
      }
    });
  }

  iniciarArraste(tipo: TipoImagemLoja, evento: PointerEvent, quadro: HTMLElement) {
    if (this.reposicionando() !== tipo || this.salvandoPosicao() || (evento.pointerType === 'mouse' && evento.button !== 0)) {
      return;
    }
    evento.preventDefault();
    quadro.setPointerCapture(evento.pointerId);
    this.arraste = {
      pointerId: evento.pointerId,
      inicioX: evento.clientX,
      inicioY: evento.clientY,
      posicaoInicial: { ...this.rascunhoPosicao() },
      sobra: this.sobraDe(quadro),
    };
  }

  arrastar(evento: PointerEvent) {
    const arraste = this.arraste;
    if (!arraste || evento.pointerId !== arraste.pointerId) {
      return;
    }
    this.rascunhoPosicao.set({
      x: moverPosicao(arraste.posicaoInicial.x, evento.clientX - arraste.inicioX, arraste.sobra.x),
      y: moverPosicao(arraste.posicaoInicial.y, evento.clientY - arraste.inicioY, arraste.sobra.y),
    });
  }

  terminarArraste(evento: PointerEvent) {
    if (this.arraste?.pointerId === evento.pointerId) {
      this.arraste = null;
    }
  }

  /** Setas movem 1% (Shift: 10%) no eixo que tem sobra; Enter salva e Esc cancela. */
  moverComTeclado(tipo: TipoImagemLoja, evento: KeyboardEvent, quadro: HTMLElement) {
    if (this.reposicionando() !== tipo || this.salvandoPosicao()) {
      return;
    }
    if (evento.key === 'Escape') {
      evento.preventDefault();
      this.cancelarReposicao();
      return;
    }
    if (evento.key === 'Enter') {
      evento.preventDefault();
      this.salvarPosicao(tipo);
      return;
    }
    const passo = evento.shiftKey ? 10 : 1;
    // Sentido em que a imagem anda. Como no arraste, subir a imagem mostra mais da parte de baixo.
    const direcoes: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    };
    const direcao = direcoes[evento.key];
    if (!direcao) {
      return;
    }
    evento.preventDefault();
    const sobra = this.sobraDe(quadro);
    const atual = this.rascunhoPosicao();
    this.rascunhoPosicao.set({
      x: sobra.x >= SOBRA_MINIMA_PX ? limitarPosicao(atual.x - direcao[0] * passo) : atual.x,
      y: sobra.y >= SOBRA_MINIMA_PX ? limitarPosicao(atual.y - direcao[1] * passo) : atual.y,
    });
  }

  private sobraDe(quadro: HTMLElement): { x: number; y: number } {
    const imagem = quadro.querySelector('img');
    if (!imagem) {
      return { x: 0, y: 0 };
    }
    return sobraDoEnquadramento(imagem.naturalWidth, imagem.naturalHeight, quadro.clientWidth, quadro.clientHeight);
  }

  aoEscolherImagem(tipo: TipoImagemLoja, evento: Event) {
    const input = evento.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    input.value = '';
    if (!arquivo || this.imagemOcupada()) {
      return;
    }
    const erro = validarImagemLoja(arquivo, tipo);
    this.definirErroImagem(tipo, erro ?? '');
    if (erro) {
      return;
    }
    this.enviandoImagem.set(tipo);
    this.artesaoService.enviarImagemLoja(tipo, arquivo).subscribe({
      next: (loja) => {
        this.atualizarImagens(loja);
        this.enviandoImagem.set(null);
        if (tipo === 'logo') {
          this.avisoLogoFalhou.set(false);
        }
      },
      error: (erro: HttpErrorResponse) => {
        this.enviandoImagem.set(null);
        this.definirErroImagem(tipo, erro.error?.mensagem || 'Não foi possível enviar a imagem.');
      }
    });
  }

  removerImagem(tipo: TipoImagemLoja) {
    if (this.imagemOcupada()) {
      return;
    }
    this.definirErroImagem(tipo, '');
    this.removendoImagem.set(tipo);
    this.artesaoService.removerImagemLoja(tipo).subscribe({
      next: (loja) => {
        this.atualizarImagens(loja);
        this.removendoImagem.set(null);
      },
      error: (erro: HttpErrorResponse) => {
        this.removendoImagem.set(null);
        this.definirErroImagem(tipo, erro.error?.mensagem || 'Não foi possível remover a imagem.');
      }
    });
  }

  erroDoLink(tipo: TipoLinkSocial): string | null {
    const definicao = LINKS_SOCIAIS.find(d => d.tipo === tipo)!;
    return validarLinkSocial(definicao, this.links[tipo]);
  }

  temErroNosLinks(): boolean {
    return LINKS_SOCIAIS.some(d => this.erroDoLink(d.tipo) !== null);
  }

  linksAlterados(): boolean {
    return LINKS_SOCIAIS.some(d => (this.links[d.tipo] ?? '').trim() !== this.linksOriginais[d.tipo]);
  }

  limparAvisosLinks() {
    this.mensagemLinks.set('');
    this.erroLinks.set('');
  }

  salvarLinks() {
    if (this.salvandoLinks() || !this.linksAlterados() || this.temErroNosLinks()) {
      return;
    }
    this.limparAvisosLinks();
    const links: LinkSocial[] = LINKS_SOCIAIS
      .map(d => ({ tipo: d.tipo, url: (this.links[d.tipo] ?? '').trim() }))
      .filter(l => l.url);
    this.salvandoLinks.set(true);
    this.artesaoService.atualizarLinksLoja(links).subscribe({
      next: (loja) => {
        this.preencherLinks(loja);
        this.salvandoLinks.set(false);
        this.mensagemLinks.set('Redes sociais salvas.');
      },
      error: (erro: HttpErrorResponse) => {
        this.salvandoLinks.set(false);
        this.erroLinks.set(erro.error?.mensagem || 'Não foi possível salvar as redes sociais.');
      }
    });
  }

  criarMinhaLoja() {
    this.router.navigate(['/criar-loja']);
  }

  dadosAlterados(): boolean {
    return this.nome.trim() !== this.nomeOriginal
      || this.dominio !== this.dominioOriginal
      || this.descricao.trim() !== this.descricaoOriginal;
  }

  aoMudarEndereco(valor: string) {
    this.dominio = valor.replace(/ /g, '-');
    this.limparAvisos();
  }

  limparAvisos() {
    this.mensagemDados.set('');
    this.erroDados.set('');
  }

  salvar() {
    if (!this.dadosAlterados() || this.salvando()) {
      return;
    }
    this.limparAvisos();
    const nome = this.nome.trim();
    const dominio = this.dominio;
    const descricao = this.descricao.trim();
    if (!nome || nome.length > NOME_LOJA_MAXIMO) {
      this.erroDados.set('O nome da loja deve ter de 1 a 200 caracteres.');
      return;
    }
    if (!enderecoValido(dominio)) {
      this.erroDados.set('Use só letras minúsculas, números e hífens, sem hífen no início ou no fim.');
      return;
    }
    if (descricao.length > DESCRICAO_LOJA_MAXIMA) {
      this.erroDados.set('A descrição deve ter no máximo 2000 caracteres.');
      return;
    }

    this.salvando.set(true);
    if (dominio === this.dominioOriginal) {
      this.gravar(nome, dominio, descricao);
      return;
    }
    this.artesaoService.consultarDominio(dominio).subscribe({
      next: (resposta) => {
        if (!resposta.disponivel) {
          this.salvando.set(false);
          this.erroDados.set('Este endereço não está disponível. Escolha outro.');
          return;
        }
        this.gravar(nome, dominio, descricao);
      },
      error: () => {
        this.salvando.set(false);
        this.erroDados.set('Não foi possível verificar o endereço.');
      }
    });
  }

  abrirExclusao() {
    this.erroExclusao.set('');
    this.modalExclusao.set(true);
  }

  fecharExclusao() {
    if (this.excluindo()) {
      return;
    }
    this.modalExclusao.set(false);
  }

  confirmarExclusao() {
    this.excluindo.set(true);
    this.erroExclusao.set('');
    this.artesaoService.deletarLoja().subscribe({
      next: () => {
        this.modalExclusao.set(false);
        this.excluindo.set(false);
        this.carregar();
      },
      error: () => {
        this.excluindo.set(false);
        this.erroExclusao.set('Não foi possível excluir a loja.');
      }
    });
  }

  private gravar(nome: string, dominio: string, descricao: string) {
    this.artesaoService.atualizarDadosLoja({
      nome,
      dominio,
      descricao: descricao ? descricao : null
    }).subscribe({
      next: (loja) => {
        this.preencher(loja);
        this.salvando.set(false);
        this.mensagemDados.set('Alterações salvas.');
      },
      error: (erro: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erroDados.set(erro.error?.mensagem || 'Não foi possível salvar a loja.');
      }
    });
  }

  private carregar() {
    this.carregando.set(true);
    this.artesaoService.getMeLoja().subscribe({
      next: (loja) => {
        this.preencher(loja);
        this.carregando.set(false);
        this.carregarProdutos(loja.dominio);
      },
      error: () => {
        this.loja.set(null);
        this.carregando.set(false);
      }
    });
  }

  posicaoDe(produto: ProdutoGestao): string {
    return objectPosition(produto.posicaoCapa);
  }

  precoDe(preco: number | null): string {
    return preco === null ? 'Sem preço' : formatarPreco(preco);
  }

  private carregarProdutos(dominio: string) {
    this.carregandoProdutos.set(true);
    this.erroProdutos.set('');
    this.gestaoProduto.listarDaLoja(dominio).subscribe({
      next: produtos => {
        this.produtos.set(produtos);
        this.carregandoProdutos.set(false);
      },
      error: () => {
        this.carregandoProdutos.set(false);
        this.erroProdutos.set('Não foi possível carregar os produtos. Recarregue a página.');
      }
    });
  }

  private preencher(loja: MeResponseLoja) {
    const descricao = loja.descricao ?? '';
    this.loja.set({ ...loja, ativo: loja.ativo !== false });
    this.nome = loja.nomeLoja;
    this.dominio = loja.dominio;
    this.descricao = descricao;
    this.dataCriacao = formatarDataHora(loja.dataCriacao ?? '');
    this.nomeOriginal = loja.nomeLoja;
    this.dominioOriginal = loja.dominio;
    this.dominioOriginalPublico.set(loja.dominio);
    this.descricaoOriginal = descricao;
    this.preencherLinks(loja);
  }

  /** So as imagens mudam: nao apaga o que a pessoa ainda esta digitando nos outros formularios. */
  private atualizarImagens(loja: MeResponseLoja) {
    const atual = this.loja();
    this.loja.set(atual ? {
      ...atual,
      urlLogo: loja.urlLogo,
      urlBanner: loja.urlBanner,
      posicaoLogo: loja.posicaoLogo,
      posicaoBanner: loja.posicaoBanner,
    } : loja);
  }

  private preencherLinks(loja: MeResponseLoja) {
    const links = linksVazios();
    for (const link of loja.links ?? []) {
      links[link.tipo] = link.url;
    }
    this.links = { ...links };
    this.linksOriginais = links;
  }

  private definirErroImagem(tipo: TipoImagemLoja, mensagem: string) {
    this.erroImagem.update(erros => ({ ...erros, [tipo]: mensagem }));
  }
}

function linksVazios(): Record<TipoLinkSocial, string> {
  return { INSTAGRAM: '', YOUTUBE: '', TIKTOK: '', X: '', DISCORD: '', SITE: '', PORTFOLIO: '' };
}

function formatarDataHora(valor: string): string {
  if (!valor) {
    return '';
  }
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) {
    return valor;
  }
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(data);
}
