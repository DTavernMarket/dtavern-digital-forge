import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { JanelaDeclaracaoComponent } from '../../components/janela-declaracao/janela-declaracao.component';
import {
  AjusteCapa,
  DeclaracaoMarcada,
  formatarPreco,
  formatarTamanho,
  lerPreco,
  listarExtensoes,
  ofertaMudou,
  PendenciaPublicacao,
  ProdutoGestao,
  ProdutoRascunho,
  RegrasCadastroProduto,
  ROTULO_PENDENCIA,
  ROTULO_STATUS,
  SISTEMAS_SUGERIDOS,
  validarArquivoProduto,
  validarCapa
} from '../../models/produto-gestao';
import {
  limitarPosicao,
  moverPosicao,
  objectPosition,
  POSICAO_CENTRO,
  PosicaoImagem,
  SOBRA_MINIMA_PX,
  sobraDoEnquadramento
} from '../../models/identidade-loja';
import { CategoriaProdutoResponse, CategoriaProdutoService } from '../../services/categoria-produto.service';
import { FalhaEnvioBucket, GestaoProdutoService } from '../../services/gestao-produto.service';
import { mensagemDoErro } from '../../utils/erro-produto';

const AVISO_CRIADO = 'produtoCriado';

/** Valores usados ate as regras do backend chegarem (o backend e quem valida). */
const REGRAS_PADRAO: RegrasCadastroProduto = {
  precoMinimo: 5,
  tituloMaximo: 100,
  descricaoMaxima: 2000,
  sistemasMaximo: 10,
  capaTamanhoMaximoBytes: 5 * 1024 * 1024,
  capaFormatos: ['jpg', 'jpeg', 'png', 'webp'],
  arquivoTamanhoMaximoBytes: 500 * 1024 * 1024,
  arquivoExtensoes: ['pdf', 'png', 'jpg', 'jpeg', 'zip', 'mp3', 'wav'],
  declaracaoTitularidade: { versao: '', texto: '' },
};

/**
 * Cadastro e edicao de produto: /conta/loja/produtos/novo e /conta/loja/produtos/:id/editar (F1.3).
 * Publicar, e mudar arquivo, titulo ou descricao de um publicado, passam pela declaracao (F1.4).
 */
@Component({
  selector: 'app-produto-form',
  standalone: true,
  imports: [FormsModule, RouterLink, JanelaDeclaracaoComponent],
  template: `
    <div class="mx-auto max-w-3xl">
      <a routerLink="/conta/loja/produtos" class="mb-4 inline-flex min-h-[44px] items-center text-sm text-scroll-beige/80 underline-offset-4 hover:text-candlelight-gold hover:underline">
        Voltar para produtos
      </a>

      <div class="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 class="text-2xl font-medieval font-bold text-scroll-beige md:text-3xl">
            {{ produto() ? 'Editar produto' : 'Novo produto' }}
          </h1>
          @if (produto(); as p) {
            <p class="mt-1 break-all text-xs text-scroll-beige/70 md:text-sm">/artesao/{{ p.dominioLoja }}/produto/{{ p.slug }}</p>
          } @else {
            <p class="mt-1 text-xs text-scroll-beige/70 md:text-sm">Comece pelo título. O restante pode ser preenchido depois.</p>
          }
        </div>
        @if (produto(); as p) {
          <span class="w-max rounded-full border px-3 py-1 text-xs font-semibold"
                [class]="p.status === 'PUBLICADO' ? 'border-candlelight-gold bg-candlelight-gold text-tavern-wood' : 'border-scroll-beige/50 text-scroll-beige'">
            {{ rotuloStatus[p.status] }}
          </span>
        }
      </div>

      @if (erroCarregar()) {
        <div class="card-padrao rounded-xl p-5 sm:p-6" role="alert">
          <p class="text-sm text-red-800">{{ erroCarregar() }}</p>
          <a routerLink="/conta/loja" class="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-tavern-wood px-6 py-2 font-semibold text-candlelight-gold">Ir para minha loja</a>
        </div>
      } @else {
        <div class="flex flex-col gap-10">

          <!-- O que falta para publicar: guia o artesao enquanto ele preenche -->
          @if (produto(); as p) {
            <section aria-labelledby="titulo-pendencias" class="rounded-xl border border-brass-accent/60 bg-midnight-brown/40 p-5 text-scroll-beige sm:p-6">
              @if (p.pendenciasPublicacao.length) {
                <h2 id="titulo-pendencias" class="font-semibold text-candlelight-gold">{{ p.status === 'PUBLICADO' ? 'Falta completar' : 'Falta para publicar' }}</h2>
                <ul class="mt-3 flex flex-wrap gap-2">
                  @for (pendencia of p.pendenciasPublicacao; track pendencia) {
                    <li>
                      <a [href]="'#' + ancoraDa(pendencia)" (click)="irPara($event, pendencia)"
                         class="inline-flex min-h-[36px] items-center rounded-full border border-scroll-beige/40 px-3 text-sm hover:border-candlelight-gold hover:text-candlelight-gold">
                        {{ rotuloPendencia[pendencia] }}
                      </a>
                    </li>
                  }
                </ul>
                @if (p.status !== 'PUBLICADO') {
                  <p class="mt-3 text-xs text-scroll-beige/70">O que você já salvou fica guardado. Só você vê este produto até publicar.</p>
                }
              } @else if (p.status === 'PUBLICADO') {
                <h2 id="titulo-pendencias" class="font-semibold text-candlelight-gold">Publicado na sua loja</h2>
                <p class="mt-1 text-sm text-scroll-beige/80">O que você salvar aqui aparece na hora para quem visita a loja. Para tirar do ar, use Despublicar na lista de produtos.</p>
              } @else {
                <h2 id="titulo-pendencias" class="font-semibold text-candlelight-gold">Pronto para publicar</h2>
                <p class="mt-1 text-sm text-scroll-beige/80">
                  {{ alterado() ? 'Salve as alterações antes de publicar.' : 'O produto já tem tudo o que a publicação exige.' }}
                </p>
                <button type="button" (click)="pedirPublicacao()" [disabled]="alterado() || ocupado() || salvando()"
                        class="mt-4 min-h-[44px] rounded-lg bg-candlelight-gold px-6 py-2 font-semibold text-tavern-wood transition-colors enabled:hover:bg-warm-amber disabled:cursor-not-allowed disabled:opacity-50">
                  Publicar
                </button>
              }
              <a [routerLink]="['/conta/loja/produtos', p.id, 'previa']" class="mt-3 flex min-h-[44px] w-max items-center text-sm text-scroll-beige/85 underline underline-offset-4 hover:text-candlelight-gold">Ver prévia da página</a>
            </section>
          }

          <!-- Dados do produto -->
          <section aria-labelledby="titulo-dados">
            <h2 id="titulo-dados" class="mb-4 border-b border-brass-accent/50 pb-2 text-xl font-medieval font-bold tracking-wide text-scroll-beige">Dados do produto</h2>
            <form (ngSubmit)="salvar()" class="card-padrao space-y-5 rounded-xl p-5 sm:p-6" [attr.aria-busy]="carregando()" novalidate>
              <div>
                <label class="mb-2 block text-sm font-semibold text-midnight-brown" for="titulo">Título</label>
                <input id="titulo" name="titulo" type="text" required [attr.maxlength]="regras().tituloMaximo"
                       [ngModel]="nome" (ngModelChange)="nome = $event; aoEditar()"
                       [readonly]="carregando()" [class.campo-skeleton]="carregando()"
                       [attr.aria-invalid]="tentouSalvar() && !nome.trim()"
                       class="w-full rounded-lg border border-brass-accent/50 bg-white/60 px-4 py-2 text-midnight-brown" />
                <div class="mt-1 flex justify-between gap-4 text-xs text-midnight-brown/70">
                  <span>
                    @if (produto()?.slugFixo) {
                      O endereço do produto não muda mais, mesmo que você troque o título.
                    } @else {
                      O endereço do produto acompanha o título até a primeira publicação.
                    }
                  </span>
                  <span class="shrink-0">{{ nome.length }}/{{ regras().tituloMaximo }}</span>
                </div>
                @if (tentouSalvar() && !nome.trim()) {
                  <p class="mt-1 text-sm text-red-800">Informe o título do produto.</p>
                }
              </div>

              <div id="campo-descricao">
                <label class="mb-2 block text-sm font-semibold text-midnight-brown" for="descricao">Descrição</label>
                <textarea id="descricao" name="descricao" rows="7" [attr.maxlength]="regras().descricaoMaxima"
                          [ngModel]="descricao" (ngModelChange)="descricao = $event; aoEditar()"
                          [readonly]="carregando()" [class.campo-skeleton]="carregando()"
                          aria-describedby="ajuda-descricao"
                          class="w-full resize-y rounded-lg border border-brass-accent/50 bg-white/60 px-4 py-2 text-midnight-brown"></textarea>
                <div id="ajuda-descricao" class="mt-1 flex justify-between gap-4 text-xs text-midnight-brown/70">
                  <span>Conte o que vem no arquivo e como usar na mesa. Texto simples; as quebras de linha são mantidas.</span>
                  <span class="shrink-0">{{ descricao.length }}/{{ regras().descricaoMaxima }}</span>
                </div>
              </div>

              <div class="grid gap-5 sm:grid-cols-2">
                <div id="campo-categoria">
                  <label class="mb-2 block text-sm font-semibold text-midnight-brown" for="categoria">Categoria</label>
                  <select id="categoria" name="categoria" [ngModel]="codigoCategoria" (ngModelChange)="codigoCategoria = $event; aoEditar()"
                          [disabled]="carregando()" [class.campo-skeleton]="carregando()"
                          class="min-h-[44px] w-full rounded-lg border border-brass-accent/50 bg-white/60 px-4 py-2 text-midnight-brown">
                    <option [ngValue]="null">Escolha uma categoria</option>
                    @for (categoria of categorias(); track categoria.codigo) {
                      <option [ngValue]="categoria.codigo">{{ categoria.nome }}</option>
                    }
                  </select>
                </div>

                <div id="campo-preco">
                  <label class="mb-2 block text-sm font-semibold text-midnight-brown" for="preco">Preço</label>
                  <div class="flex items-stretch overflow-hidden rounded-lg border border-brass-accent/50 bg-white/60 focus-within:ring-2 focus-within:ring-brass-accent"
                       [class.campo-skeleton]="carregando()">
                    <span class="flex items-center border-r border-brass-accent/40 px-3 text-sm text-midnight-brown/70" aria-hidden="true">R$</span>
                    <input id="preco" name="preco" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00"
                           [ngModel]="precoTexto" (ngModelChange)="precoTexto = $event; aoEditar()"
                           (blur)="formatarPrecoDigitado()"
                           [readonly]="carregando()" aria-describedby="ajuda-preco"
                           [attr.aria-invalid]="!!erroPreco()"
                           class="min-w-0 flex-1 bg-transparent px-3 py-2 text-midnight-brown outline-none" />
                  </div>
                  <p id="ajuda-preco" class="mt-1 text-xs text-midnight-brown/70">Mínimo de {{ precoMinimoTexto() }}.</p>
                  @if (erroPreco()) {
                    <p class="mt-1 text-sm text-red-800">{{ erroPreco() }}</p>
                  }
                </div>
              </div>

              <fieldset id="campo-sistemas" class="space-y-3">
                <legend class="mb-2 block text-sm font-semibold text-midnight-brown">Sistemas compatíveis</legend>
                @if (sistemas.length) {
                  <ul class="flex flex-wrap gap-2" aria-label="Sistemas escolhidos">
                    @for (sistema of sistemas; track sistema) {
                      <li class="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-tavern-wood pl-3 text-sm text-scroll-beige">
                        {{ sistema }}
                        <button type="button" (click)="removerSistema(sistema)" [disabled]="carregando()"
                                class="flex h-9 w-9 items-center justify-center rounded-full text-scroll-beige/80 hover:text-candlelight-gold"
                                [attr.aria-label]="'Remover ' + sistema">
                          <span aria-hidden="true">×</span>
                        </button>
                      </li>
                    }
                  </ul>
                }
                @if (sugestoesRestantes().length && sistemas.length < regras().sistemasMaximo) {
                  <div class="flex flex-wrap gap-2" aria-label="Sugestões">
                    @for (sugestao of sugestoesRestantes(); track sugestao) {
                      <button type="button" (click)="adicionarSistema(sugestao)" [disabled]="carregando()"
                              class="min-h-[36px] rounded-full border border-dashed border-brass-accent px-3 text-sm text-midnight-brown hover:border-solid hover:bg-white/60">
                        + {{ sugestao }}
                      </button>
                    }
                  </div>
                }
                @if (sistemas.length < regras().sistemasMaximo) {
                  <div class="flex gap-2">
                    <label class="sr-only" for="outro-sistema">Outro sistema</label>
                    <input id="outro-sistema" name="outroSistema" type="text" maxlength="60" placeholder="Outro sistema"
                           [(ngModel)]="sistemaDigitado" (keydown.enter)="$event.preventDefault(); adicionarSistemaDigitado()"
                           [readonly]="carregando()"
                           class="min-w-0 flex-1 rounded-lg border border-brass-accent/50 bg-white/60 px-4 py-2 text-midnight-brown" />
                    <button type="button" (click)="adicionarSistemaDigitado()" [disabled]="carregando() || !sistemaDigitado.trim()"
                            class="min-h-[44px] rounded-lg border border-brass-accent/60 px-4 text-sm font-semibold text-midnight-brown disabled:opacity-50">
                      Adicionar
                    </button>
                  </div>
                } @else {
                  <p class="text-xs text-midnight-brown/70">Limite de {{ regras().sistemasMaximo }} sistemas atingido.</p>
                }
                <p class="rounded-lg bg-midnight-brown/5 px-3 py-2 text-xs text-midnight-brown/80">
                  Indicar compatibilidade com um sistema não concede licença de uso da marca nem significa endosso de quem é dono dele.
                  Veja os <a routerLink="/termos-uso" class="underline underline-offset-2">Termos de Uso</a>.
                </p>
              </fieldset>

              <div class="flex flex-col gap-3 border-t border-brass-accent/30 pt-5 sm:flex-row sm:items-center">
                <button type="submit" [disabled]="carregando() || salvando() || (!!produto() && !alterado())"
                        class="min-h-[44px] rounded-lg bg-tavern-wood px-6 py-2 font-semibold text-candlelight-gold transition-all duration-200 enabled:cursor-pointer enabled:shadow-sm enabled:hover:-translate-y-0.5 enabled:hover:bg-midnight-brown enabled:hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50">
                  {{ salvando() ? 'Salvando...' : !produto() ? 'Criar rascunho' : produto()!.status === 'RASCUNHO' ? 'Salvar rascunho' : 'Salvar alterações' }}
                </button>
                <p class="text-sm" role="status" aria-live="polite"
                   [class]="erroSalvar() ? 'text-red-800' : 'text-especialidade-tag'">
                  {{ erroSalvar() || mensagemSalvar() }}
                </p>
              </div>
            </form>
          </section>

          <!-- Capa e arquivo: so depois do primeiro salvamento (o produto precisa existir) -->
          <section aria-labelledby="titulo-capa" id="campo-capa">
            <h2 id="titulo-capa" class="mb-4 border-b border-brass-accent/50 pb-2 text-xl font-medieval font-bold tracking-wide text-scroll-beige">Capa</h2>
            <div class="card-padrao rounded-xl p-5 sm:p-6">
              @if (!produto()) {
                <p class="text-sm text-midnight-brown/80">Crie o rascunho para enviar a capa.</p>
              } @else {
                <div
                  #quadroCapa
                  id="quadro-capa"
                  class="quadro-imagem relative mx-auto aspect-[4/3] w-full max-w-2xl overflow-hidden rounded-lg border border-brass-accent/50 bg-midnight-brown/10"
                  [class.quadro-reposicionando]="reposicionandoCapa()"
                  [class.quadro-ocupado]="enviandoCapa() || removendoCapa()"
                  [attr.tabindex]="reposicionandoCapa() ? 0 : null"
                  [attr.role]="reposicionandoCapa() ? 'group' : null"
                  [attr.aria-label]="reposicionandoCapa() ? 'Arraste a imagem ou use as setas do teclado para ajustar o enquadramento' : null"
                  (pointerdown)="iniciarArraste($event, quadroCapa)"
                  (pointermove)="arrastar($event)"
                  (pointerup)="terminarArraste($event)"
                  (pointercancel)="terminarArraste($event)"
                  (keydown)="moverComTeclado($event, quadroCapa)"
                >
                  @if (produto()!.capa?.url) {
                    @if (capaInteira()) {
                      <!-- A sobra ao redor da capa inteira e preenchida com a propria imagem desfocada -->
                      <img [src]="produto()!.capa!.url" alt="" aria-hidden="true" draggable="false"
                           class="fundo-desfocado pointer-events-none absolute inset-0 h-full w-full select-none object-cover" />
                    }
                    <img
                      [src]="produto()!.capa!.url"
                      [alt]="'Capa de ' + produto()!.nome"
                      draggable="false"
                      class="relative h-full w-full select-none"
                      [class.object-contain]="capaInteira()"
                      [class.object-cover]="!capaInteira()"
                      [class.opacity-60]="enviandoCapa() || removendoCapa() || salvandoAjuste()"
                      [style.object-position]="capaInteira() ? null : objectPositionCapa()"
                    />
                    @if (reposicionandoCapa()) {
                      <span class="pointer-events-none absolute inset-0 m-auto h-max w-max max-w-[85%] rounded-md bg-black/60 px-3 py-1.5 text-center text-xs text-white">
                        {{ semSobra() ? 'A imagem já aparece inteira' : 'Arraste para ajustar' }}
                      </span>
                    }

                    <!-- Opcoes dentro da imagem, no canto superior direito (como na logo e no banner da loja) -->
                    <div
                      class="barra-imagem absolute right-2 top-2 flex items-stretch divide-x divide-white/20 overflow-hidden rounded-md bg-black/60 text-xs text-white shadow-md backdrop-blur-sm"
                      (pointerdown)="$event.stopPropagation()"
                      (keydown)="$event.stopPropagation()"
                    >
                      @if (reposicionandoCapa()) {
                        <button type="button" class="opcao-imagem" (click)="salvarPosicao()" [disabled]="salvandoPosicao()">
                          {{ salvandoPosicao() ? 'Salvando...' : 'Salvar posição' }}
                        </button>
                        <button type="button" class="opcao-imagem" (click)="cancelarReposicao()" [disabled]="salvandoPosicao()">Cancelar</button>
                      } @else {
                        <label for="arquivo-capa" class="opcao-imagem" [class.cursor-pointer]="!ocupado()" [class.opcao-desativada]="ocupado()">
                          {{ enviandoCapa() ? 'Enviando...' : 'Trocar' }}
                        </label>
                        @if (!capaInteira()) {
                          <button type="button" class="opcao-imagem" (click)="iniciarReposicao(quadroCapa)" [disabled]="ocupado()">Reposicionar</button>
                        }
                        @if (produto()!.status !== 'PUBLICADO') {
                          <button type="button" class="opcao-imagem" (click)="removerCapa()" [disabled]="ocupado()">
                            {{ removendoCapa() ? 'Removendo...' : 'Remover' }}
                          </button>
                        }
                      }
                    </div>
                  } @else {
                    <div class="flex h-full flex-col items-center justify-center gap-3 px-2 text-center">
                      <span class="text-sm text-midnight-brown/60">Sem capa</span>
                      <label for="arquivo-capa"
                             class="inline-flex min-h-[44px] items-center rounded-lg bg-tavern-wood px-4 py-2 text-sm font-semibold text-candlelight-gold"
                             [class.cursor-pointer]="!ocupado()" [class.opacity-50]="ocupado()" [class.pointer-events-none]="ocupado()">
                        {{ enviandoCapa() ? 'Enviando...' : 'Enviar capa' }}
                      </label>
                    </div>
                  }
                </div>
                <input id="arquivo-capa" type="file" class="sr-only" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                       [disabled]="ocupado()" (change)="aoEscolherCapa($event)" />
                @if (produto()!.capa?.url) {
                  <fieldset class="mx-auto mt-3 w-full max-w-2xl" [disabled]="ocupado()">
                    <legend class="sr-only">Como a capa aparece no quadro</legend>
                    <div class="mx-auto grid w-full max-w-md grid-cols-2 gap-1 rounded-lg border border-brass-accent/50 bg-white/50 p-1">
                      @for (opcao of opcoesAjuste; track opcao.valor) {
                        <label class="ajuste-opcao flex min-h-[40px] cursor-pointer items-center justify-center rounded-md px-3 text-center text-sm text-midnight-brown"
                               [class.ajuste-ativo]="produto()!.ajusteCapa === opcao.valor">
                          <input type="radio" name="ajuste-capa" class="sr-only" [value]="opcao.valor"
                                 [checked]="produto()!.ajusteCapa === opcao.valor" (change)="ajustarCapa(opcao.valor)" />
                          {{ opcao.rotulo }}
                        </label>
                      }
                    </div>
                  </fieldset>
                }
                <p class="mx-auto mt-3 max-w-2xl text-center text-xs text-midnight-brown/70">
                  É a primeira imagem que o comprador vê na loja e na página do produto.
                  @if (produto()!.capa?.url && !capaInteira()) {
                    Ela cobre o quadro 4:3; use Reposicionar para escolher o que aparece.
                  } @else {
                    Aparece inteira, em qualquer formato (vertical, quadrada ou horizontal).
                  }
                  JPG, PNG ou WebP, até {{ tamanhoCapa() }}.
                </p>
                @if (erroCapa()) {
                  <p class="mt-2 text-center text-sm text-red-800" role="alert">{{ erroCapa() }}</p>
                }
              }
            </div>
          </section>

          <section aria-labelledby="titulo-arquivo" id="campo-arquivo">
            <h2 id="titulo-arquivo" class="mb-4 border-b border-brass-accent/50 pb-2 text-xl font-medieval font-bold tracking-wide text-scroll-beige">Arquivo do produto</h2>
            <div class="card-padrao space-y-4 rounded-xl p-5 sm:p-6">
              @if (!produto()) {
                <p class="text-sm text-midnight-brown/80">Crie o rascunho para enviar o arquivo.</p>
              } @else {
                <p class="text-xs text-midnight-brown/70">
                  É o que o comprador recebe. Um arquivo por produto: para vários arquivos, junte tudo num .zip.
                  Formatos {{ extensoesArquivo() }}, até {{ tamanhoArquivo() }}.
                  O arquivo fica guardado de forma privada, sem link público.
                </p>

                @if (produto()!.arquivo; as arquivo) {
                  <div class="flex flex-col gap-3 rounded-lg border border-brass-accent/40 bg-white/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div class="min-w-0">
                      <p class="break-all font-semibold text-midnight-brown">{{ arquivo.nomeArquivo }}</p>
                      <p class="text-xs text-midnight-brown/70">{{ formatoDe(arquivo.nomeArquivo) }} · {{ formatarTamanho(arquivo.tamanhoBytes) }}</p>
                    </div>
                    <div class="flex flex-wrap gap-2">
                      <button type="button" (click)="baixarArquivo()" [disabled]="ocupado()"
                              class="min-h-[44px] rounded-lg border border-brass-accent/60 px-4 text-sm text-midnight-brown disabled:opacity-50">
                        {{ baixando() ? 'Gerando link...' : 'Baixar para conferir' }}
                      </button>
                      @if (produto()!.status !== 'PUBLICADO') {
                        <button type="button" (click)="removerArquivo()" [disabled]="ocupado()"
                                class="min-h-[44px] rounded-lg border border-brass-accent/60 px-4 text-sm text-midnight-brown disabled:opacity-50">
                          {{ removendoArquivo() ? 'Removendo...' : 'Remover' }}
                        </button>
                      }
                    </div>
                  </div>
                }

                @if (envioArquivo(); as envio) {
                  <div role="status" aria-live="polite">
                    <div class="mb-1 flex justify-between text-sm text-midnight-brown">
                      <span>{{ envio.conferindo ? 'Conferindo o arquivo...' : 'Enviando ' + envio.nome }}</span>
                      @if (!envio.conferindo) {
                        <span>{{ envio.percentual }}%</span>
                      }
                    </div>
                    <div class="h-2 overflow-hidden rounded-full bg-midnight-brown/10">
                      <div class="h-full rounded-full bg-brass-accent transition-[width] duration-300"
                           [style.width.%]="envio.conferindo ? 100 : envio.percentual"
                           [class.animate-pulse]="envio.conferindo"></div>
                    </div>
                    @if (!envio.conferindo) {
                      <button type="button" (click)="cancelarEnvio()" class="mt-2 min-h-[44px] text-sm text-midnight-brown underline underline-offset-2">Cancelar envio</button>
                    }
                  </div>
                } @else {
                  <label for="arquivo-produto"
                         class="inline-flex min-h-[44px] items-center rounded-lg bg-tavern-wood px-4 py-2 text-sm font-semibold text-candlelight-gold"
                         [class.cursor-pointer]="!ocupado()" [class.opacity-50]="ocupado()" [class.pointer-events-none]="ocupado()">
                    {{ produto()!.arquivo ? 'Trocar arquivo' : 'Enviar arquivo' }}
                  </label>
                }
                <input id="arquivo-produto" type="file" class="sr-only" [accept]="aceitarArquivo()"
                       [disabled]="ocupado()" (change)="aoEscolherArquivo($event)" />
                @if (erroArquivo()) {
                  <p class="text-sm text-red-800" role="alert">{{ erroArquivo() }}</p>
                }
                @if (mensagemArquivo()) {
                  <p class="text-sm text-especialidade-tag" role="status">{{ mensagemArquivo() }}</p>
                }
              }
            </div>
          </section>
        </div>
      }
    </div>

    @switch (declarando()) {
      @case ('publicar') {
        <app-janela-declaracao
          [titulo]="'Publicar “' + produto()!.nome + '”'"
          explicacao="O produto aparece na sua loja assim que você confirmar. Você pode despublicar quando quiser."
          rotuloConfirmar="Publicar" rotuloOcupada="Publicando..."
          [ocupada]="publicando()" [erro]="erroDeclaracao()"
          (confirmar)="publicar($event)" (cancelar)="declarando.set(null)" />
      }
      @case ('salvar') {
        <app-janela-declaracao
          titulo="Salvar em produto publicado"
          explicacao="Você mudou o título ou a descrição de um produto que já está na loja. Confirme a declaração para o novo conteúdo."
          rotuloConfirmar="Salvar alterações" rotuloOcupada="Salvando..."
          (confirmar)="enviarDados($event)" (cancelar)="declarando.set(null)" />
      }
      @case ('arquivo') {
        <app-janela-declaracao
          titulo="Trocar arquivo de produto publicado"
          [explicacao]="'“' + arquivoEscolhido!.name + '” vai substituir o arquivo atual. Confirme a declaração para o novo arquivo.'"
          rotuloConfirmar="Trocar arquivo"
          (confirmar)="enviarArquivo(arquivoEscolhido!, $event)" (cancelar)="declarando.set(null)" />
      }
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
      .quadro-imagem .barra-imagem { opacity: 0; }

      .quadro-imagem:hover .barra-imagem,
      .quadro-imagem:focus-within .barra-imagem,
      .quadro-reposicionando .barra-imagem,
      .quadro-ocupado .barra-imagem { opacity: 1; }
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

    .quadro-reposicionando:active { cursor: grabbing; }

    /* Fundo da capa inteira: a propria imagem ampliada e desfocada, escurecida para a capa se destacar. */
    .fundo-desfocado {
      filter: blur(24px) brightness(0.55);
      transform: scale(1.15);
    }

    .ajuste-opcao:focus-within {
      outline: 2px solid #C58B3D;
      outline-offset: 1px;
    }

    .ajuste-ativo {
      background: #4B2E19;
      color: #FFD36A;
      font-weight: 600;
    }

    fieldset:disabled .ajuste-opcao {
      cursor: not-allowed;
      opacity: 0.6;
    }

    .quadro-reposicionando:focus-visible { outline-style: solid; }

    @keyframes campo-skeleton {
      0% { background-position: 100% 50%; }
      100% { background-position: 0 50%; }
    }

    @media (prefers-reduced-motion: reduce) {
      .campo-skeleton { animation: none; }
    }
  `]
})
export class ProdutoFormComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private gestao = inject(GestaoProdutoService);
  private categoriaService = inject(CategoriaProdutoService);
  private destroyRef = inject(DestroyRef);

  readonly rotuloPendencia = ROTULO_PENDENCIA;
  readonly rotuloStatus = ROTULO_STATUS;
  readonly formatarTamanho = formatarTamanho;

  produto = signal<ProdutoGestao | null>(null);
  regras = signal<RegrasCadastroProduto>(REGRAS_PADRAO);
  categorias = signal<CategoriaProdutoResponse[]>([]);
  carregando = signal(false);
  erroCarregar = signal('');

  salvando = signal(false);
  tentouSalvar = signal(false);
  erroSalvar = signal('');
  mensagemSalvar = signal('');
  private versao = signal(0);

  enviandoCapa = signal(false);
  removendoCapa = signal(false);
  erroCapa = signal('');
  reposicionandoCapa = signal(false);
  salvandoAjuste = signal(false);
  readonly opcoesAjuste: { valor: AjusteCapa; rotulo: string }[] = [
    { valor: 'INTEIRA', rotulo: 'Imagem inteira' },
    { valor: 'PREENCHER', rotulo: 'Preencher o quadro' },
  ];
  capaInteira = computed(() => (this.produto()?.ajusteCapa ?? 'INTEIRA') === 'INTEIRA');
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

  envioArquivo = signal<{ nome: string; percentual: number; conferindo: boolean } | null>(null);
  removendoArquivo = signal(false);
  baixando = signal(false);
  erroArquivo = signal('');
  mensagemArquivo = signal('');
  private envioEmAndamento: Subscription | null = null;

  /** Qual acao esta esperando a declaracao de titularidade (janela aberta). */
  declarando = signal<'publicar' | 'salvar' | 'arquivo' | null>(null);
  publicando = signal(false);
  erroDeclaracao = signal('');
  arquivoEscolhido: File | null = null;

  nome = '';
  descricao = '';
  codigoCategoria: string | null = null;
  precoTexto = '';
  sistemas: string[] = [];
  sistemaDigitado = '';
  private original: ProdutoRascunho | null = null;

  ocupado = computed(() =>
    this.carregando() || this.enviandoCapa() || this.removendoCapa() || this.reposicionandoCapa() || this.salvandoAjuste() || !!this.envioArquivo()
    || this.removendoArquivo() || this.baixando());

  precoMinimoTexto = computed(() => formatarPreco(this.regras().precoMinimo));
  tamanhoCapa = computed(() => formatarTamanho(this.regras().capaTamanhoMaximoBytes));
  tamanhoArquivo = computed(() => formatarTamanho(this.regras().arquivoTamanhoMaximoBytes));
  extensoesArquivo = computed(() => listarExtensoes(this.regras().arquivoExtensoes));
  aceitarArquivo = computed(() => this.regras().arquivoExtensoes.map(e => '.' + e).join(','));

  /** Sugestoes ainda nao escolhidas (le versao() para recalcular quando a lista muda). */
  sugestoesRestantes = computed(() => {
    this.versao();
    const escolhidos = new Set(this.sistemas.map(s => s.toLowerCase()));
    return SISTEMAS_SUGERIDOS.filter(s => !escolhidos.has(s.toLowerCase()));
  });

  alterado = computed(() => {
    this.versao();
    if (!this.original) {
      return true;
    }
    return JSON.stringify(this.rascunhoAtual()) !== JSON.stringify(this.original);
  });

  erroPreco = computed(() => {
    this.versao();
    const preco = lerPreco(this.precoTexto);
    if (preco === null) {
      return '';
    }
    if (Number.isNaN(preco)) {
      return 'Use só números, com até 2 casas decimais. Exemplo: 19,90.';
    }
    if (preco < this.regras().precoMinimo) {
      return `O preço mínimo é ${this.precoMinimoTexto()}.`;
    }
    return '';
  });

  ngOnInit() {
    // Sair da tela cancela um envio em andamento (o PUT para o bucket e abortado).
    this.destroyRef.onDestroy(() => this.envioEmAndamento?.unsubscribe());

    this.gestao.regras().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: regras => this.regras.set(regras),
      error: () => { /* segue com os valores padrao; o backend valida mesmo assim */ }
    });
    this.categoriaService.buscarCategorias().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: categorias => this.categorias.set(ordenarCategorias(categorias)),
    });

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.carregar(Number(id));
      }
    });
  }

  aoEditar() {
    this.versao.update(v => v + 1);
    this.erroSalvar.set('');
    this.mensagemSalvar.set('');
  }

  // ------------------------------------------------------------------ sistemas

  adicionarSistema(sistema: string) {
    const limpo = sistema.trim().replace(/\s+/g, ' ');
    if (!limpo || this.sistemas.length >= this.regras().sistemasMaximo) {
      return;
    }
    if (!this.sistemas.some(s => s.toLowerCase() === limpo.toLowerCase())) {
      this.sistemas = [...this.sistemas, limpo];
      this.aoEditar();
    }
  }

  adicionarSistemaDigitado() {
    this.adicionarSistema(this.sistemaDigitado);
    this.sistemaDigitado = '';
  }

  removerSistema(sistema: string) {
    this.sistemas = this.sistemas.filter(s => s !== sistema);
    this.aoEditar();
  }

  formatarPrecoDigitado() {
    const preco = lerPreco(this.precoTexto);
    if (preco !== null && !Number.isNaN(preco)) {
      this.precoTexto = preco.toFixed(2).replace('.', ',');
    }
  }

  // ---------------------------------------------------------------- salvar

  salvar() {
    this.tentouSalvar.set(true);
    if (!this.nome.trim() || this.erroPreco()) {
      return;
    }
    if (this.produto()?.status === 'PUBLICADO' && this.original && ofertaMudou(this.original, this.rascunhoAtual())) {
      this.declarando.set('salvar');
      return;
    }
    this.enviarDados();
  }

  enviarDados(declaracao?: DeclaracaoMarcada) {
    this.declarando.set(null);
    const dados = this.rascunhoAtual();
    const atual = this.produto();
    this.salvando.set(true);
    this.erroSalvar.set('');
    this.mensagemSalvar.set('');

    const pedido = atual ? this.gestao.salvar(atual.id, dados, declaracao) : this.gestao.criar(dados);
    pedido.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: produto => {
        this.salvando.set(false);
        this.tentouSalvar.set(false);
        this.preencher(produto);
        if (atual) {
          this.mensagemSalvar.set(produto.status === 'RASCUNHO' ? 'Rascunho salvo.' : 'Alterações salvas.');
        } else {
          // A rota de edicao cria outra instancia desta tela: o aviso vai pelo state da navegacao.
          this.router.navigate(['/conta/loja/produtos', produto.id, 'editar'],
            { replaceUrl: true, state: { [AVISO_CRIADO]: true } });
        }
      },
      error: (erro: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erroSalvar.set(mensagemDoErro(erro, 'Não foi possível salvar. Tente de novo.'));
      }
    });
  }

  // --------------------------------------------------------------- publicar

  pedirPublicacao() {
    this.erroDeclaracao.set('');
    this.declarando.set('publicar');
  }

  publicar(declaracao: DeclaracaoMarcada) {
    const produto = this.produto();
    if (!produto) {
      return;
    }
    this.erroDeclaracao.set('');
    this.publicando.set(true);
    this.gestao.publicar(produto.id, declaracao).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: publicado => {
        this.publicando.set(false);
        this.declarando.set(null);
        this.preencher(publicado);
      },
      error: (e: HttpErrorResponse) => {
        this.publicando.set(false);
        this.erroDeclaracao.set(mensagemDoErro(e, 'Não foi possível publicar. Tente de novo.'));
      }
    });
  }

  // ------------------------------------------------------------------ capa

  aoEscolherCapa(evento: Event) {
    const input = evento.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    input.value = '';
    const produto = this.produto();
    if (!arquivo || !produto) {
      return;
    }
    this.erroCapa.set('');
    const erro = validarCapa(arquivo, this.regras());
    if (erro) {
      this.erroCapa.set(erro);
      return;
    }
    this.enviandoCapa.set(true);
    this.gestao.enviarCapa(produto.id, arquivo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: atualizado => {
        this.enviandoCapa.set(false);
        this.atualizarMidias(atualizado);
      },
      error: (e: HttpErrorResponse) => {
        this.enviandoCapa.set(false);
        this.erroCapa.set(mensagemDoErro(e, 'Não foi possível enviar a capa. Tente de novo.'));
      }
    });
  }

  removerCapa() {
    const produto = this.produto();
    if (!produto) {
      return;
    }
    this.erroCapa.set('');
    this.removendoCapa.set(true);
    this.gestao.removerCapa(produto.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: atualizado => {
        this.removendoCapa.set(false);
        this.atualizarMidias(atualizado);
      },
      error: (e: HttpErrorResponse) => {
        this.removendoCapa.set(false);
        this.erroCapa.set(mensagemDoErro(e, 'Não foi possível remover a capa. Tente de novo.'));
      }
    });
  }

  // ------------------------------------------------------ reposicionar a capa

  ajustarCapa(ajuste: AjusteCapa) {
    const produto = this.produto();
    if (!produto || produto.ajusteCapa === ajuste || this.ocupado()) {
      return;
    }
    this.erroCapa.set('');
    // Mostra a escolha na hora; se o backend recusar, volta para a anterior.
    const anterior = produto.ajusteCapa;
    this.produto.set({ ...produto, ajusteCapa: ajuste });
    this.salvandoAjuste.set(true);
    this.gestao.ajustarCapa(produto.id, ajuste).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: atualizado => {
        this.salvandoAjuste.set(false);
        this.atualizarMidias(atualizado);
      },
      error: (e: HttpErrorResponse) => {
        this.salvandoAjuste.set(false);
        const atual = this.produto();
        if (atual) {
          this.produto.set({ ...atual, ajusteCapa: anterior });
        }
        this.erroCapa.set(mensagemDoErro(e, 'Não foi possível mudar o ajuste da capa. Tente de novo.'));
      }
    });
  }

  /** Enquanto reposiciona, mostra o rascunho; fora disso, a posicao salva. */
  objectPositionCapa(): string {
    return objectPosition(this.reposicionandoCapa() ? this.rascunhoPosicao() : this.produto()?.posicaoCapa);
  }

  iniciarReposicao(quadro: HTMLElement) {
    const produto = this.produto();
    if (this.ocupado() || !produto?.capa?.url) {
      return;
    }
    this.erroCapa.set('');
    this.rascunhoPosicao.set({ ...produto.posicaoCapa });
    this.reposicionandoCapa.set(true);
    const sobra = this.sobraDe(quadro);
    this.semSobra.set(sobra.x < SOBRA_MINIMA_PX && sobra.y < SOBRA_MINIMA_PX);
    setTimeout(() => quadro.focus());
  }

  cancelarReposicao() {
    if (this.salvandoPosicao()) {
      return;
    }
    this.arraste = null;
    this.reposicionandoCapa.set(false);
  }

  salvarPosicao() {
    const produto = this.produto();
    if (!produto || this.salvandoPosicao() || !this.reposicionandoCapa()) {
      return;
    }
    const posicao = this.rascunhoPosicao();
    if (posicao.x === produto.posicaoCapa.x && posicao.y === produto.posicaoCapa.y) {
      this.reposicionandoCapa.set(false);
      return;
    }
    this.salvandoPosicao.set(true);
    this.gestao.reposicionarCapa(produto.id, posicao).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: atualizado => {
        this.atualizarMidias(atualizado);
        this.salvandoPosicao.set(false);
        this.reposicionandoCapa.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.salvandoPosicao.set(false);
        this.erroCapa.set(mensagemDoErro(e, 'Não foi possível salvar a posição. Tente de novo.'));
      }
    });
  }

  iniciarArraste(evento: PointerEvent, quadro: HTMLElement) {
    if (!this.reposicionandoCapa() || this.salvandoPosicao() || (evento.pointerType === 'mouse' && evento.button !== 0)) {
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
  moverComTeclado(evento: KeyboardEvent, quadro: HTMLElement) {
    if (!this.reposicionandoCapa() || this.salvandoPosicao()) {
      return;
    }
    if (evento.key === 'Escape') {
      evento.preventDefault();
      this.cancelarReposicao();
      return;
    }
    if (evento.key === 'Enter') {
      evento.preventDefault();
      this.salvarPosicao();
      return;
    }
    const passo = evento.shiftKey ? 10 : 1;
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

  // --------------------------------------------------------------- arquivo

  aoEscolherArquivo(evento: Event) {
    const input = evento.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    input.value = '';
    const produto = this.produto();
    if (!arquivo || !produto) {
      return;
    }
    this.erroArquivo.set('');
    this.mensagemArquivo.set('');
    const erro = validarArquivoProduto(arquivo, this.regras());
    if (erro) {
      this.erroArquivo.set(erro);
      return;
    }

    if (produto.status === 'PUBLICADO') {
      this.arquivoEscolhido = arquivo;
      this.declarando.set('arquivo');
      return;
    }
    this.enviarArquivo(arquivo);
  }

  enviarArquivo(arquivo: File, declaracao?: DeclaracaoMarcada) {
    this.declarando.set(null);
    const produto = this.produto();
    if (!produto) {
      return;
    }
    const trocando = !!produto.arquivo;
    this.envioArquivo.set({ nome: arquivo.name, percentual: 0, conferindo: false });
    this.envioEmAndamento = this.gestao.enviarArquivo(produto.id, arquivo, declaracao).subscribe({
      next: etapa => {
        if (etapa.tipo === 'progresso') {
          this.envioArquivo.set({ nome: arquivo.name, percentual: etapa.percentual, conferindo: false });
        } else if (etapa.tipo === 'conferindo') {
          this.envioArquivo.set({ nome: arquivo.name, percentual: 100, conferindo: true });
        } else {
          this.atualizarMidias(etapa.produto);
          this.mensagemArquivo.set(trocando ? 'Arquivo trocado. O anterior foi apagado.' : 'Arquivo enviado.');
        }
      },
      error: (e: unknown) => {
        this.envioArquivo.set(null);
        this.envioEmAndamento = null;
        this.erroArquivo.set(e instanceof FalhaEnvioBucket
          ? e.message
          : mensagemDoErro(e as HttpErrorResponse, 'Não foi possível enviar o arquivo. Tente de novo.'));
      },
      complete: () => {
        this.envioArquivo.set(null);
        this.envioEmAndamento = null;
      }
    });
  }

  cancelarEnvio() {
    this.envioEmAndamento?.unsubscribe();
    this.envioEmAndamento = null;
    this.envioArquivo.set(null);
    this.mensagemArquivo.set('Envio cancelado.');
  }

  removerArquivo() {
    const produto = this.produto();
    if (!produto) {
      return;
    }
    this.erroArquivo.set('');
    this.mensagemArquivo.set('');
    this.removendoArquivo.set(true);
    this.gestao.removerArquivo(produto.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: atualizado => {
        this.removendoArquivo.set(false);
        this.atualizarMidias(atualizado);
        this.mensagemArquivo.set('Arquivo removido.');
      },
      error: (e: HttpErrorResponse) => {
        this.removendoArquivo.set(false);
        this.erroArquivo.set(mensagemDoErro(e, 'Não foi possível remover o arquivo. Tente de novo.'));
      }
    });
  }

  baixarArquivo() {
    const produto = this.produto();
    if (!produto) {
      return;
    }
    this.erroArquivo.set('');
    this.baixando.set(true);
    this.gestao.urlDownloadArquivo(produto.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: download => {
        this.baixando.set(false);
        // A URL ja manda o navegador salvar o arquivo (Content-Disposition: attachment).
        window.location.assign(download.url);
      },
      error: (e: HttpErrorResponse) => {
        this.baixando.set(false);
        this.erroArquivo.set(mensagemDoErro(e, 'Não foi possível gerar o link de download. Tente de novo.'));
      }
    });
  }

  formatoDe(nome: string): string {
    const ponto = nome.lastIndexOf('.');
    return ponto < 0 ? 'Arquivo' : nome.slice(ponto + 1).toUpperCase();
  }

  // --------------------------------------------------------------- pendencias

  ancoraDa(pendencia: PendenciaPublicacao): string {
    const ancoras: Record<PendenciaPublicacao, string> = {
      DESCRICAO: 'campo-descricao',
      CATEGORIA: 'campo-categoria',
      SISTEMA_COMPATIVEL: 'campo-sistemas',
      PRECO: 'campo-preco',
      CAPA: 'campo-capa',
      ARQUIVO: 'campo-arquivo',
    };
    return ancoras[pendencia];
  }

  /** Rola ate o campo da pendencia e coloca o foco nele (o href com # nao funciona com o router). */
  irPara(evento: Event, pendencia: PendenciaPublicacao) {
    evento.preventDefault();
    const alvo = document.getElementById(this.ancoraDa(pendencia));
    if (!alvo) {
      return;
    }
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    alvo.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'center' });
    const focavel = alvo.querySelector<HTMLElement>('input:not([type=file]), textarea, select, button, label[for]');
    focavel?.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------ interno

  private carregar(id: number) {
    if (this.produto()?.id === id) {
      return;
    }
    if (!Number.isInteger(id) || id <= 0) {
      this.erroCarregar.set('Produto não encontrado.');
      return;
    }
    this.carregando.set(true);
    this.gestao.buscar(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: produto => {
        this.carregando.set(false);
        this.preencher(produto);
        if (history.state?.[AVISO_CRIADO]) {
          this.mensagemSalvar.set('Rascunho criado. Agora envie a capa e o arquivo.');
        }
      },
      error: (e: HttpErrorResponse) => {
        this.carregando.set(false);
        this.erroCarregar.set(e.status === 403
          ? 'Este produto é de outra loja. Você só pode editar os produtos da sua loja.'
          : e.status === 404
            ? 'Produto não encontrado.'
            : 'Não foi possível carregar o produto. Tente de novo.');
      }
    });
  }

  private preencher(produto: ProdutoGestao) {
    this.produto.set(produto);
    this.nome = produto.nome;
    this.descricao = produto.descricao ?? '';
    this.codigoCategoria = produto.codigoCategoria;
    this.precoTexto = produto.preco === null ? '' : Number(produto.preco).toFixed(2).replace('.', ',');
    this.sistemas = [...produto.sistemasCompativeis];
    this.original = this.rascunhoAtual();
    this.versao.update(v => v + 1);
  }

  /** Capa e arquivo mudam sem apagar o que a pessoa ainda esta digitando no formulario. */
  private atualizarMidias(produto: ProdutoGestao) {
    const atual = this.produto();
    this.produto.set(atual ? {
      ...atual,
      capa: produto.capa,
      posicaoCapa: produto.posicaoCapa,
      ajusteCapa: produto.ajusteCapa,
      arquivo: produto.arquivo,
      pendenciasPublicacao: produto.pendenciasPublicacao,
    } : produto);
  }

  private rascunhoAtual(): ProdutoRascunho {
    const preco = lerPreco(this.precoTexto);
    return {
      nome: this.nome.trim(),
      descricao: this.descricao.trim() ? this.descricao : null,
      codigoCategoria: this.codigoCategoria,
      sistemasCompativeis: [...this.sistemas],
      preco: preco === null || Number.isNaN(preco) ? null : preco,
    };
  }
}

/** "Outros" vai para o fim da lista; o resto em ordem alfabetica (como vem da API). */
function ordenarCategorias(categorias: CategoriaProdutoResponse[]): CategoriaProdutoResponse[] {
  return [...categorias].sort((a, b) =>
    (a.codigo === 'OUTROS' ? 1 : 0) - (b.codigo === 'OUTROS' ? 1 : 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
}
