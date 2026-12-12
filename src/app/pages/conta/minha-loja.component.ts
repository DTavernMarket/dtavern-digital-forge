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
import { urlPublicaLoja } from '../../models/loja-publica';
import { formatarPreco, ProdutoGestao, ROTULO_STATUS } from '../../models/produto-gestao';
import { IconeLinkComponent } from '../../components/icone-link/icone-link.component';
import { copiarTexto } from '../../utils/copiar-texto';

@Component({
  selector: 'app-minha-loja',
  standalone: true,
  host: { '(document:click)': 'aoClicarFora($event)' },
  imports: [FormsModule, RouterLink, IconeLinkComponent],
  template: `
    @if (!carregando() && !loja()) {
      <div class="folha">
        <section class="secao-folha">
          <div>
            <h1 class="titulo-secao">Minha loja</h1>
            <p class="explicacao-secao">Você ainda não tem uma loja.</p>
          </div>
          <div class="space-y-4">
            <p class="text-sm leading-relaxed text-midnight-brown/80">
              Com uma loja você publica mapas, tokens, aventuras e o que mais criar para as mesas de RPG.
            </p>
            <button type="button" (click)="criarMinhaLoja()" class="botao-principal">Criar minha loja</button>
          </div>
        </section>
      </div>
    } @else {
      <div class="flex flex-col gap-8">
        @if (erroGeral()) {
          <p class="rounded-lg bg-[#8b2a1e]/15 px-4 py-3 text-sm text-red-200">{{ erroGeral() }}</p>
        }

        @if (avisoCriada()) {
          <div class="rounded-xl border border-candlelight-gold/50 bg-candlelight-gold/10 px-5 py-4 text-scroll-beige" role="status">
            <p class="font-semibold text-candlelight-gold">Sua loja foi criada.</p>
            <p class="mt-1 text-sm text-scroll-beige/80">Coloque um banner e as suas redes sociais para a página da loja ficar completa.</p>
            @if (avisoLogoFalhou()) {
              <p class="mt-2 text-sm text-red-200">Não foi possível enviar a logo. Envie de novo pelo botão ao lado da logo.</p>
            }
          </div>
        }

        <!-- Letreiro: banner e logo como aparecem para quem visita a loja, editaveis no lugar. -->
        <section class="folha" aria-labelledby="nome-loja-titulo">
          <div
            #quadroBanner
            id="quadro-banner"
            class="quadro-imagem relative aspect-[3/1] w-full overflow-hidden rounded-t-2xl bg-midnight-brown/15"
            [class.campo-skeleton]="carregando()"
            [class.quadro-reposicionando]="reposicionando() === 'banner'"
            [class.quadro-ocupado]="enviandoImagem() === 'banner' || removendoImagem() === 'banner'"
            [attr.tabindex]="reposicionando() === 'banner' ? 0 : null"
            [attr.role]="reposicionando() === 'banner' ? 'group' : null"
            [attr.aria-label]="reposicionando() === 'banner' ? 'Arraste a imagem ou use as setas do teclado para ajustar o enquadramento do banner' : null"
            (pointerdown)="iniciarArraste('banner', $event, quadroBanner)"
            (pointermove)="arrastar($event)"
            (pointerup)="terminarArraste($event)"
            (pointercancel)="terminarArraste($event)"
            (keydown)="moverComTeclado('banner', $event, quadroBanner)"
          >
            @if (urlImagem('banner')) {
              <img [src]="urlImagem('banner')" alt="Banner da loja" draggable="false" class="h-full w-full select-none object-cover" [style.object-position]="objectPositionDe('banner')" />
              @if (reposicionando() === 'banner') {
                <span class="dica-arraste">{{ semSobra() ? 'A imagem já aparece inteira' : 'Arraste para ajustar' }}</span>
              }
              <div class="barra-imagem right-2 top-2" (pointerdown)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
                @if (reposicionando() === 'banner') {
                  <button type="button" class="opcao-imagem" (click)="salvarPosicao('banner')" [disabled]="salvandoPosicao()">{{ salvandoPosicao() ? 'Salvando...' : 'Salvar posição' }}</button>
                  <button type="button" class="opcao-imagem" (click)="cancelarReposicao()" [disabled]="salvandoPosicao()">Cancelar</button>
                } @else {
                  <label for="arquivo-banner" class="opcao-imagem" [class.cursor-pointer]="!imagemOcupada()" [class.opcao-desativada]="carregando() || imagemOcupada()">{{ enviandoImagem() === 'banner' ? 'Enviando...' : 'Trocar banner' }}</label>
                  <button type="button" class="opcao-imagem" (click)="iniciarReposicao('banner', quadroBanner)" [disabled]="imagemOcupada()">Reposicionar</button>
                  <button type="button" class="opcao-imagem" (click)="removerImagem('banner')" [disabled]="imagemOcupada()">{{ removendoImagem() === 'banner' ? 'Removendo...' : 'Remover' }}</button>
                }
              </div>
            } @else if (!carregando()) {
              <div class="banner-vazio flex h-full items-center justify-center p-3">
                <label for="arquivo-banner" class="inline-flex min-h-[40px] items-center rounded-lg bg-black/45 px-4 py-2 text-sm font-semibold text-candlelight-gold backdrop-blur-sm" [class.cursor-pointer]="!imagemOcupada()" [class.opacity-50]="imagemOcupada()" [class.pointer-events-none]="imagemOcupada()">
                  {{ enviandoImagem() === 'banner' ? 'Enviando...' : 'Enviar banner' }}
                </label>
              </div>
            }
          </div>
          <input id="arquivo-banner" type="file" class="sr-only" [accept]="tiposAceitos" [disabled]="carregando() || imagemOcupada()" (change)="aoEscolherImagem('banner', $event)" />

          <div class="flex flex-col gap-4 px-5 pb-6 sm:flex-row sm:items-end sm:gap-6 sm:px-8">
            <div class="logo-editavel relative -mt-12 shrink-0 self-start sm:-mt-16 sm:self-auto" (keydown.escape)="fecharMenuLogo(true)">
              <div
                #quadroLogo
                id="quadro-logo"
                class="quadro-imagem relative h-28 w-28 overflow-hidden rounded-2xl border-4 border-[#f6eedf] bg-[#efe3cc] shadow-lg sm:h-32 sm:w-32"
                [class.campo-skeleton]="carregando()"
                [class.quadro-reposicionando]="reposicionando() === 'logo'"
                [class.quadro-ocupado]="enviandoImagem() === 'logo' || removendoImagem() === 'logo'"
                [attr.tabindex]="reposicionando() === 'logo' ? 0 : null"
                [attr.role]="reposicionando() === 'logo' ? 'group' : null"
                [attr.aria-label]="reposicionando() === 'logo' ? 'Arraste a imagem ou use as setas do teclado para ajustar o enquadramento da logo' : null"
                (pointerdown)="iniciarArraste('logo', $event, quadroLogo)"
                (pointermove)="arrastar($event)"
                (pointerup)="terminarArraste($event)"
                (pointercancel)="terminarArraste($event)"
                (keydown)="moverComTeclado('logo', $event, quadroLogo)"
              >
                @if (urlImagem('logo')) {
                  <img [src]="urlImagem('logo')" alt="Logo da loja" draggable="false" class="h-full w-full select-none object-cover" [style.object-position]="objectPositionDe('logo')" />
                  @if (reposicionando() === 'logo') {
                    <span class="dica-arraste">{{ semSobra() ? 'Já aparece inteira' : 'Arraste' }}</span>
                  }
                } @else if (!carregando()) {
                  <span class="selo h-full w-full rounded-none text-4xl !shadow-none" aria-hidden="true">{{ inicialLoja() }}</span>
                }

                @if (enviandoImagem() === 'logo' || removendoImagem() === 'logo') {
                  <span class="dica-arraste">{{ enviandoImagem() === 'logo' ? 'Enviando...' : 'Removendo...' }}</span>
                } @else if (!carregando() && reposicionando() !== 'logo') {
                  <!-- A logo inteira e o botao de editar: escurece e mostra o lapis ao passar o mouse. -->
                  <button
                    #botaoLogo
                    type="button"
                    class="editar-logo"
                    [class.editar-logo-aberto]="menuLogo()"
                    [attr.aria-label]="urlImagem('logo') ? 'Editar logo' : 'Enviar logo'"
                    [attr.aria-haspopup]="urlImagem('logo') ? 'menu' : null"
                    [attr.aria-expanded]="urlImagem('logo') ? menuLogo() : null"
                    [attr.aria-controls]="urlImagem('logo') ? 'menu-logo' : null"
                    [disabled]="imagemOcupada()"
                    (click)="aoClicarLogo(inputLogo)"
                  >
                    <svg class="lapis" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </button>
                }
              </div>

              @if (menuLogo()) {
                <div id="menu-logo" role="menu" aria-label="Opções da logo" class="menu-logo">
                  <button type="button" role="menuitem" class="item-menu-logo" (click)="fecharMenuLogo(); inputLogo.click()">Trocar logo</button>
                  <button type="button" role="menuitem" class="item-menu-logo" (click)="fecharMenuLogo(); iniciarReposicao('logo', quadroLogo)">Reposicionar</button>
                  <button type="button" role="menuitem" class="item-menu-logo item-menu-perigo" (click)="fecharMenuLogo(); removerImagem('logo')">Remover logo</button>
                </div>
              }
            </div>
            <input #inputLogo id="arquivo-logo" type="file" class="sr-only" tabindex="-1" [accept]="tiposAceitos" [disabled]="carregando() || imagemOcupada()" (change)="aoEscolherImagem('logo', $event)" />

            <div class="min-w-0 flex-1 sm:pt-5">
              @if (carregando()) {
                <span class="campo-skeleton block h-7 w-56 rounded" aria-hidden="true"></span>
              } @else {
                <h1 id="nome-loja-titulo" class="break-words font-medieval text-2xl font-bold leading-tight text-tavern-wood sm:text-3xl">{{ nomeOriginalPublico() }}</h1>
                <p class="mt-1 text-sm text-midnight-brown/65">
                  artesao/{{ dominioOriginalPublico() }}
                  @if (!loja()!.ativo) { <span class="ml-2 rounded-full bg-midnight-brown/10 px-2 py-0.5 text-xs font-medium">Desativada</span> }
                </p>
              }
              @if (!carregando() && loja()!.ativo) {
                <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <a [routerLink]="['/artesao', dominioOriginalPublico()]" class="botao-principal">Ver minha loja</a>
                  <button type="button" class="botao-secundario !w-11 shrink-0 !px-0" aria-label="Copiar link da loja" title="Copiar link da loja" (click)="copiarLink()">
                    <app-icone-link />
                  </button>
                  <span class="min-w-0 break-all text-sm" aria-live="polite">
                    @if (avisoLink() === 'copiado') { <span class="aviso-ok">Link copiado.</span> }
                    @if (avisoLink() === 'falhou') { Copie daqui: {{ linkDaLoja() }} }
                  </span>
                </div>
              }
              @if (reposicionando() === 'logo') {
                <div class="mt-3 flex flex-wrap gap-2" (keydown)="$event.stopPropagation()">
                  <button type="button" class="botao-mini botao-mini-forte" (click)="salvarPosicao('logo')" [disabled]="salvandoPosicao()">{{ salvandoPosicao() ? 'Salvando...' : 'Salvar posição da logo' }}</button>
                  <button type="button" class="botao-mini" (click)="cancelarReposicao()" [disabled]="salvandoPosicao()">Cancelar</button>
                </div>
              }
            </div>
          </div>

          <div class="border-t border-brass-accent/30 px-5 py-3 sm:px-8" aria-live="polite">
            <p class="ajuda !mt-0">Logo quadrada, de 400×400 px ou maior. Banner no formato 3:1, de preferência 1500×500 px. JPG, PNG ou WebP, até 5 MB.</p>
            @if (erroImagem().logo) { <p class="aviso-erro mt-1">Logo: {{ erroImagem().logo }}</p> }
            @if (erroImagem().banner) { <p class="aviso-erro mt-1">Banner: {{ erroImagem().banner }}</p> }
          </div>
        </section>

        @if (!carregando() && loja()!.ativo) {
          <section aria-labelledby="titulo-produtos">
            <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 id="titulo-produtos" class="font-medieval text-xl font-bold text-scroll-beige">
                Produtos
                @if (produtos().length) { <span class="ml-1 font-body text-base font-normal text-scroll-beige/55">({{ produtos().length }})</span> }
              </h2>
              <a routerLink="/conta/loja/produtos/novo" class="inline-flex min-h-[44px] items-center rounded-lg bg-candlelight-gold px-4 py-2 text-sm font-semibold text-tavern-wood transition-colors hover:bg-warm-amber focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-candlelight-gold">
                Novo produto
              </a>
            </div>
            <div class="folha p-2">
              @if (carregandoProdutos()) {
                <p class="p-4 text-sm text-midnight-brown/70">Carregando produtos...</p>
              } @else if (erroProdutos()) {
                <p class="aviso-erro p-4">{{ erroProdutos() }}</p>
              } @else if (!produtos().length) {
                <div class="px-4 py-8 text-center">
                  <p class="font-medium text-midnight-brown">Sua estante está vazia.</p>
                  <p class="mx-auto mt-1 max-w-sm text-sm text-midnight-brown/70">Comece só pelo título do primeiro produto. O resto você completa quando quiser.</p>
                </div>
              } @else {
                <ul class="divide-y divide-brass-accent/25">
                  @for (produto of produtos(); track produto.id) {
                    <li>
                      <a [routerLink]="['/conta/loja/produtos', produto.id, 'editar']" class="item-produto">
                        <div class="relative h-14 w-20 shrink-0 overflow-hidden rounded-md border border-brass-accent/40 bg-midnight-brown/10">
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
                          <p class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-midnight-brown/70">
                            <span class="status" [class.status-publicado]="produto.status === 'PUBLICADO'">{{ rotuloStatus[produto.status] }}</span>
                            @if (produto.pendenciasPublicacao.length) {
                              <span>Falta {{ produto.pendenciasPublicacao.length }} {{ produto.pendenciasPublicacao.length === 1 ? 'item' : 'itens' }} para publicar</span>
                            }
                          </p>
                        </div>
                        <span class="shrink-0 text-sm font-medium tabular-nums text-midnight-brown/80">{{ precoDe(produto.preco) }}</span>
                      </a>
                    </li>
                  }
                </ul>
              }
            </div>
          </section>
        }

        <div class="folha">
          <section class="secao-folha" aria-labelledby="titulo-dados-loja">
            <div>
              <h2 id="titulo-dados-loja" class="titulo-secao">Dados da loja</h2>
              <p class="explicacao-secao">O nome e a descrição aparecem no topo da página da loja.</p>
            </div>
            <form (ngSubmit)="salvar()" class="space-y-5" [attr.aria-busy]="carregando()">
              @if (!carregando() && !loja()!.ativo) {
                <p class="text-sm text-midnight-brown/80">Esta loja está desativada.</p>
              }
              <div>
                <label class="rotulo" for="nomeLoja">Nome da loja</label>
                <input id="nomeLoja" name="nomeLoja" type="text" [attr.maxlength]="nomeMaximo" [ngModel]="nome" (ngModelChange)="nome = $event; limparAvisos()" [readonly]="carregando()" [class.campo-skeleton]="carregando()" class="campo" />
              </div>
              <div>
                <label class="rotulo" for="enderecoLoja">Endereço</label>
                <div class="flex items-stretch">
                  <span class="inline-flex items-center rounded-l-lg border border-r-0 border-brass-accent/45 bg-midnight-brown/5 px-3 text-sm text-midnight-brown/60" aria-hidden="true">artesao/</span>
                  <input id="enderecoLoja" name="enderecoLoja" type="text" [attr.maxlength]="dominioMaximo" [ngModel]="dominio" (ngModelChange)="aoMudarEndereco($event)" [readonly]="carregando()" [class.campo-skeleton]="carregando()" autocapitalize="none" spellcheck="false" class="campo min-w-0 !rounded-l-none" aria-describedby="ajuda-endereco" />
                </div>
                <p id="ajuda-endereco" class="ajuda">Letras minúsculas, números e hífen, sem hífen no começo ou no fim. O espaço vira hífen.</p>
                @if (!carregando() && dominio !== dominioOriginalPublico()) {
                  <p class="aviso-atencao mt-2">Ao trocar o endereço, os links da loja que você já divulgou deixam de funcionar.</p>
                }
                @if (!carregando() && dominio && !enderecoValido(dominio)) {
                  <p class="aviso-erro mt-2">Use só letras minúsculas, números e hífens, sem hífen no início ou no fim.</p>
                }
              </div>
              <div>
                <label class="rotulo" for="descricaoLoja">Descrição</label>
                <textarea id="descricaoLoja" name="descricaoLoja" rows="5" [attr.maxlength]="descricaoMaxima" [ngModel]="descricao" (ngModelChange)="descricao = $event; limparAvisos()" [readonly]="carregando()" [class.campo-skeleton]="carregando()" class="campo resize-y"></textarea>
                <p class="ajuda text-right tabular-nums">{{ descricao.length }}/{{ descricaoMaxima }}</p>
              </div>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
                <button type="submit" [disabled]="carregando() || salvando() || !dadosAlterados()" class="botao-principal">
                  {{ salvando() ? 'Salvando...' : 'Salvar dados' }}
                </button>
                @if (mensagemDados()) { <p class="aviso-ok">{{ mensagemDados() }}</p> }
                @if (erroDados()) { <p class="aviso-erro">{{ erroDados() }}</p> }
              </div>
              @if (dataCriacao) {
                <p class="ajuda">Loja criada em {{ dataCriacao }}.</p>
              }
            </form>
          </section>

          <section class="secao-folha" aria-labelledby="titulo-redes">
            <div>
              <h2 id="titulo-redes" class="titulo-secao">Redes sociais</h2>
              <p class="explicacao-secao">Cole o endereço completo, começando com https://. Deixe em branco o que não usar.</p>
            </div>
            <form (ngSubmit)="salvarLinks()" class="space-y-5">
              <div class="grid gap-5 sm:grid-cols-2">
                @for (definicao of definicoesLinks; track definicao.tipo) {
                  <div>
                    <label class="rotulo" [attr.for]="'link-' + definicao.tipo">{{ definicao.rotulo }}</label>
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
                      class="campo placeholder:text-midnight-brown/35"
                    />
                    @if (!carregando() && erroDoLink(definicao.tipo)) {
                      <p class="aviso-erro mt-1">{{ erroDoLink(definicao.tipo) }}</p>
                    }
                  </div>
                }
              </div>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
                <button type="submit" [disabled]="carregando() || salvandoLinks() || !linksAlterados() || temErroNosLinks()" class="botao-principal">
                  {{ salvandoLinks() ? 'Salvando...' : 'Salvar redes sociais' }}
                </button>
                @if (mensagemLinks()) { <p class="aviso-ok">{{ mensagemLinks() }}</p> }
                @if (erroLinks()) { <p class="aviso-erro">{{ erroLinks() }}</p> }
              </div>
            </form>
          </section>

          <section class="secao-folha" aria-labelledby="titulo-excluir-loja">
            <div>
              <h2 id="titulo-excluir-loja" class="titulo-secao text-[#8b2a1e]">Excluir loja</h2>
            </div>
            <div class="space-y-4">
              @if (carregando() || loja()!.ativo) {
                <p class="text-sm leading-relaxed text-midnight-brown/80">Sem vendas, a loja e os produtos são apagados. Com pelo menos uma venda, mesmo gratuita, a loja é desativada e os pedidos ficam. Sua conta continua.</p>
                <button type="button" (click)="abrirExclusao()" [disabled]="carregando() || excluindo()" class="botao-perigo">Excluir loja</button>
              } @else {
                <p class="text-sm text-midnight-brown/80">A loja já foi desativada. Os pedidos permanecem.</p>
              }
            </div>
          </section>
        </div>
      </div>
    }

    @if (modalExclusao()) {
      <div class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" (click)="fecharExclusao()">
        <div role="dialog" aria-modal="true" aria-labelledby="titulo-modal-loja" class="folha max-h-[90svh] w-full max-w-md overflow-y-auto p-6" (click)="$event.stopPropagation()">
          <h2 id="titulo-modal-loja" class="titulo-secao mb-3">Excluir a loja?</h2>
          <p class="mb-5 text-sm leading-relaxed text-midnight-brown/80">
            Se a loja não tiver vendas, ela e os produtos serão apagados.
            Se houver pelo menos uma venda, mesmo gratuita, a loja e os produtos deixam de ficar ativos e os pedidos permanecem.
            Sua conta continua.
          </p>
          @if (erroExclusao()) {
            <p class="aviso-erro mb-4">{{ erroExclusao() }}</p>
          }
          <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" (click)="fecharExclusao()" class="botao-secundario">Manter loja</button>
            <button type="button" (click)="confirmarExclusao()" [disabled]="excluindo()" class="botao-perigo-cheio">
              {{ excluindo() ? 'Excluindo...' : 'Excluir loja' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .barra-imagem {
      position: absolute;
      display: flex;
      align-items: stretch;
      overflow: hidden;
      border-radius: 0.5rem;
      background: rgba(0, 0, 0, 0.6);
      font-size: 0.75rem;
      color: #fff;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      backdrop-filter: blur(4px);
      transition: opacity 150ms ease;
    }

    .barra-imagem > * + * {
      border-left: 1px solid rgba(255, 255, 255, 0.2);
    }

    /* Com mouse, as opcoes do banner aparecem ao passar sobre ele (ou com foco pelo teclado);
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
      min-height: 34px;
      padding: 0 0.7rem;
      white-space: nowrap;
    }

    .opcao-imagem:hover:not(:disabled):not(.opcao-desativada) { background: rgba(255, 255, 255, 0.15); }
    .opcao-imagem:focus-visible { outline: 2px solid #FFD36A; outline-offset: -2px; }

    .opcao-imagem:disabled,
    .opcao-desativada {
      opacity: 0.5;
      pointer-events: none;
    }

    .dica-arraste {
      pointer-events: none;
      position: absolute;
      inset: 0;
      margin: auto;
      height: max-content;
      width: max-content;
      max-width: 85%;
      border-radius: 0.375rem;
      background: rgba(0, 0, 0, 0.6);
      padding: 0.35rem 0.7rem;
      text-align: center;
      font-size: 0.75rem;
      color: #fff;
    }

    /* Banner sem imagem: tabuas de madeira em vez de um vazio cinza. */
    .banner-vazio {
      background:
        repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.12) 0 2px, transparent 2px 22%),
        linear-gradient(180deg, #6b4426, #4b2e19);
    }

    .botao-mini {
      display: inline-flex;
      min-height: 36px;
      align-items: center;
      border-radius: 0.5rem;
      border: 1px solid rgba(75, 46, 25, 0.3);
      padding: 0 0.75rem;
      font-size: 0.8rem;
      font-weight: 500;
      color: #4B2E19;
      transition: background-color 150ms ease, border-color 150ms ease;
    }

    .botao-mini:hover:not(:disabled):not(.opcao-desativada) {
      border-color: #4B2E19;
      background: rgba(75, 46, 25, 0.06);
    }

    .botao-mini-forte {
      border-color: #4B2E19;
      background: #4B2E19;
      color: #FFD36A;
    }

    .botao-mini-forte:hover:not(:disabled):not(.opcao-desativada) { background: #1C0F0A; }
    .botao-mini:focus-visible { outline: 2px solid #C58B3D; outline-offset: 2px; }
    .botao-mini:disabled { opacity: 0.5; cursor: not-allowed; }

    /* Logo: o quadro inteiro e o botao de editar. Escurece e mostra o lapis no hover/foco;
       no toque (sem hover) fica so um selinho com o lapis no canto. */
    .editar-logo {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      background: rgba(28, 15, 10, 0);
      cursor: pointer;
      transition: background-color 150ms ease;
    }

    .editar-logo .lapis {
      width: 1.75rem;
      height: 1.75rem;
      opacity: 0;
      transform: scale(0.85);
      filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.6));
      transition: opacity 150ms ease, transform 150ms ease;
    }

    .editar-logo:hover,
    .editar-logo:focus-visible,
    .editar-logo-aberto {
      background: rgba(28, 15, 10, 0.5);
    }

    .editar-logo:hover .lapis,
    .editar-logo:focus-visible .lapis,
    .editar-logo-aberto .lapis {
      opacity: 1;
      transform: scale(1);
    }

    .editar-logo:focus-visible {
      outline: 2px solid #FFD36A;
      outline-offset: -4px;
    }

    .editar-logo:disabled { cursor: not-allowed; }

    @media (hover: none) {
      .editar-logo { align-items: flex-end; justify-content: flex-end; padding: 0.35rem; }
      .editar-logo .lapis {
        width: 1.9rem;
        height: 1.9rem;
        padding: 0.4rem;
        border-radius: 9999px;
        background: rgba(28, 15, 10, 0.7);
        opacity: 1;
        transform: none;
      }
      .editar-logo-aberto { align-items: center; justify-content: center; }
    }

    .menu-logo {
      position: absolute;
      left: 0;
      top: calc(100% + 0.5rem);
      z-index: 30;
      display: flex;
      min-width: 12rem;
      flex-direction: column;
      overflow: hidden;
      border-radius: 0.75rem;
      border: 1px solid rgba(197, 139, 61, 0.5);
      background: #fbf6ec;
      padding: 0.3rem;
      box-shadow: 0 16px 32px -12px rgba(28, 15, 10, 0.55);
      animation: abrir-menu 120ms ease-out;
    }

    .item-menu-logo {
      display: flex;
      min-height: 42px;
      align-items: center;
      border-radius: 0.5rem;
      padding: 0 0.8rem;
      text-align: left;
      font-size: 0.875rem;
      font-weight: 500;
      color: #1C0F0A;
    }

    .item-menu-logo:hover,
    .item-menu-logo:focus-visible {
      background: rgba(197, 139, 61, 0.18);
      outline: none;
    }

    .item-menu-perigo { color: #8b2a1e; }
    .item-menu-perigo:hover,
    .item-menu-perigo:focus-visible { background: rgba(139, 42, 30, 0.1); }

    @keyframes abrir-menu {
      from { opacity: 0; transform: translateY(-4px); }
      to { opacity: 1; transform: none; }
    }

    @media (prefers-reduced-motion: reduce) {
      .menu-logo { animation: none; }
      .editar-logo, .editar-logo .lapis { transition: none; }
    }

    .quadro-reposicionando {
      cursor: grab;
      touch-action: none;
      outline: 2px dashed #C58B3D;
      outline-offset: -4px;
    }

    .quadro-reposicionando:active { cursor: grabbing; }
    .quadro-reposicionando:focus-visible { outline-style: solid; }

    .item-produto {
      display: flex;
      min-height: 72px;
      align-items: center;
      gap: 0.9rem;
      border-radius: 0.6rem;
      padding: 0.6rem 0.75rem;
      transition: background-color 150ms ease;
    }

    .item-produto:hover,
    .item-produto:focus-visible { background: rgba(255, 255, 255, 0.55); }
    .item-produto:focus-visible { outline: 2px solid #C58B3D; outline-offset: -2px; }

    .status {
      border-radius: 9999px;
      background: rgba(197, 139, 61, 0.2);
      padding: 0.05rem 0.55rem;
      font-weight: 600;
      color: #7a4f22;
    }

    .status-publicado {
      background: rgba(63, 107, 42, 0.15);
      color: #3f6b2a;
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
  nomeOriginalPublico = signal('');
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

  avisoLink = signal<'copiado' | 'falhou' | null>(null);

  linkDaLoja(): string {
    return urlPublicaLoja(this.dominioOriginalPublico());
  }

  async copiarLink() {
    this.avisoLink.set(null);
    this.avisoLink.set(await copiarTexto(this.linkDaLoja()) ? 'copiado' : 'falhou');
  }

  menuLogo = signal(false);

  /** Com logo, abre o menu (trocar, reposicionar, remover); sem logo, ja abre a escolha do arquivo. */
  aoClicarLogo(input: HTMLInputElement) {
    if (this.imagemOcupada()) {
      return;
    }
    if (!this.urlImagem('logo')) {
      input.click();
      return;
    }
    const abrir = !this.menuLogo();
    this.menuLogo.set(abrir);
    if (abrir) {
      setTimeout(() => (document.querySelector('#menu-logo [role="menuitem"]') as HTMLElement | null)?.focus());
    }
  }

  fecharMenuLogo(devolverFoco = false) {
    if (!this.menuLogo()) {
      return;
    }
    this.menuLogo.set(false);
    if (devolverFoco) {
      setTimeout(() => (document.querySelector('.editar-logo') as HTMLElement | null)?.focus());
    }
  }

  aoClicarFora(evento: MouseEvent) {
    if (this.menuLogo() && !(evento.target as Element | null)?.closest('.logo-editavel')) {
      this.menuLogo.set(false);
    }
  }

  inicialLoja(): string {
    return (this.nomeOriginalPublico() || '?').trim().charAt(0).toUpperCase() || '?';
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
    this.avisoLink.set(null);
    this.nomeOriginalPublico.set(loja.nomeLoja);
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
