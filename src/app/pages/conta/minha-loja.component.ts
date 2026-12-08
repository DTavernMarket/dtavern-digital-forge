import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MeResponseLoja } from '../../models/auth.model';
import { DESCRICAO_LOJA_MAXIMA, DOMINIO_MAXIMO, enderecoValido, NOME_LOJA_MAXIMO } from '../../models/dominio-loja';
import {
  IMAGEM_LOJA_TIPOS_ACEITOS,
  LINKS_SOCIAIS,
  LinkSocial,
  TipoImagemLoja,
  TipoLinkSocial,
  validarImagemLoja,
  validarLinkSocial
} from '../../models/identidade-loja';
import { ArtesaoService } from '../../services/artesao.service';

@Component({
  selector: 'app-minha-loja',
  standalone: true,
  imports: [FormsModule],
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
                <div [class]="tipo === 'logo' ? 'flex flex-col gap-4 sm:flex-row sm:items-start' : ''">
                  <div
                    class="overflow-hidden rounded-lg border border-brass-accent/50 bg-midnight-brown/10"
                    [class]="tipo === 'logo' ? 'h-28 w-28 shrink-0' : 'aspect-[3/1] w-full'"
                    [class.campo-skeleton]="carregando()"
                  >
                    @if (urlImagem(tipo)) {
                      <img [src]="urlImagem(tipo)" [alt]="tipo === 'logo' ? 'Logo da loja' : 'Banner da loja'" class="h-full w-full object-cover" />
                    } @else if (!carregando()) {
                      <div class="flex h-full items-center justify-center px-2 text-center text-sm text-midnight-brown/60">{{ tipo === 'logo' ? 'Sem logo' : 'Sem banner' }}</div>
                    }
                  </div>
                  <div [class.mt-2]="tipo === 'banner'">
                    <p class="text-xs text-midnight-brown/70">
                      {{ tipo === 'logo' ? 'Quadrada, de preferência 400×400 px ou maior.' : 'Formato 3:1, de preferência 1500×500 px.' }}
                      JPG, PNG ou WebP, até 5 MB.
                    </p>
                    <div class="mt-3 flex flex-wrap gap-2">
                      <label
                        [attr.for]="'arquivo-' + tipo"
                        class="inline-flex min-h-[44px] items-center rounded-lg bg-tavern-wood px-5 py-2 text-sm font-semibold text-candlelight-gold"
                        [class.cursor-pointer]="!imagemOcupada()"
                        [class.opacity-50]="carregando() || imagemOcupada()"
                        [class.pointer-events-none]="carregando() || imagemOcupada()"
                      >
                        {{ enviandoImagem() === tipo ? 'Enviando...' : (urlImagem(tipo) ? 'Trocar ' : 'Enviar ') + tipo }}
                      </label>
                      <input [id]="'arquivo-' + tipo" type="file" class="sr-only" [accept]="tiposAceitos" [disabled]="carregando() || imagemOcupada()" (change)="aoEscolherImagem(tipo, $event)" />
                      @if (urlImagem(tipo)) {
                        <button type="button" (click)="removerImagem(tipo)" [disabled]="imagemOcupada()" class="min-h-[44px] rounded-lg border border-brass-accent/60 px-5 py-2 text-sm text-midnight-brown disabled:opacity-50">
                          {{ removendoImagem() === tipo ? 'Removendo...' : 'Remover ' + tipo }}
                        </button>
                      }
                    </div>
                    @if (erroImagem()[tipo]) {
                      <p class="mt-2 text-sm text-red-800">{{ erroImagem()[tipo] }}</p>
                    }
                  </div>
                </div>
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
  readonly tiposImagem: TipoImagemLoja[] = ['banner', 'logo'];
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
    return this.enviandoImagem() !== null || this.removendoImagem() !== null;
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
      },
      error: () => {
        this.loja.set(null);
        this.carregando.set(false);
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
    this.loja.set(atual ? { ...atual, urlLogo: loja.urlLogo, urlBanner: loja.urlBanner } : loja);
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
