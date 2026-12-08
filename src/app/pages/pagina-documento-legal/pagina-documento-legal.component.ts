import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { BarraNavegacaoComponent } from '../../components/barra-navegacao/barra-navegacao.component';
import { RodapeComponent } from '../../components/rodape/rodape.component';
import { DocumentosLegaisService } from '../../services/documentos-legais.service';
import {
  BlocoDocumento,
  DocumentoLegal,
  blocosDoDocumento,
  dataVigenciaFormatada
} from '../../models/documento-legal.model';

/**
 * Página de um documento legal (Termos de Uso, Política de PI, Política de Privacidade).
 *
 * O texto vem do backend (tabela documento_legal): é exatamente a versão que a pessoa aceita
 * no cadastro. Para mudar o texto, publique uma nova versão por migration; não edite aqui.
 * A rota informa o documento em data.slug e uma frase de abertura em data.introducao.
 */
@Component({
  selector: 'app-pagina-documento-legal',
  standalone: true,
  imports: [CommonModule, RouterModule, BarraNavegacaoComponent, RodapeComponent],
  template: `
    <div class="min-h-screen bg-tavern-wood font-body">
      <app-barra-navegacao [isFixed]="false" />

      <main class="py-10 md:py-14">
        <div class="container mx-auto px-4 max-w-3xl">
          <article
            class="pergaminho space-y-6 bg-scroll-beige border-2 border-brass-accent/50 rounded-sm p-4 sm:p-6 md:p-10 md:px-12 text-midnight-brown shadow-[0_8px_32px_rgba(28,15,10,0.35),inset_0_1px_0_rgba(255,255,255,0.25)]"
          >
            <header class="pb-6 border-b border-midnight-brown/15">
              @if (introducao) {
                <p class="text-midnight-brown/85 text-sm md:text-base leading-relaxed mb-6 italic text-left">
                  {{ introducao }}
                </p>
              }
              <h1 class="font-medieval text-2xl sm:text-3xl md:text-4xl break-words font-bold text-midnight-brown mb-3 text-center">
                {{ documento()?.titulo ?? titulo }}
              </h1>
              @if (documento(); as doc) {
                <p class="text-center text-xs md:text-sm text-midnight-brown/65">
                  Versão {{ doc.versao }} · Vigência: {{ vigencia(doc) }}
                </p>
                @if (doc.rascunho) {
                  <p class="mt-3 text-center">
                    <span class="inline-block rounded-full border border-midnight-brown/30 bg-midnight-brown/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider">
                      Versão rascunho
                    </span>
                  </p>
                }
              }
            </header>

            @if (carregando()) {
              <p class="text-sm text-midnight-brown/70">Carregando...</p>
            } @else if (erro()) {
              <p class="text-sm text-red-800" role="alert">{{ erro() }}</p>
            } @else {
              @for (bloco of blocos(); track $index) {
                @switch (bloco.tipo) {
                  @case ('titulo') {
                    <h2 class="font-medieval text-lg sm:text-xl md:text-2xl break-words hyphens-auto font-semibold text-midnight-brown pt-4 border-t border-midnight-brown/15 first:pt-0 first:border-t-0">
                      <ng-container *ngTemplateOutlet="trechosTpl; context: { $implicit: bloco.trechos }" />
                    </h2>
                  }
                  @case ('paragrafo') {
                    <p class="text-sm md:text-base leading-relaxed text-midnight-brown/90">
                      <ng-container *ngTemplateOutlet="trechosTpl; context: { $implicit: bloco.trechos }" />
                    </p>
                  }
                  @case ('lista') {
                    <ul class="list-disc list-outside text-sm md:text-base leading-relaxed space-y-2 pl-5 text-midnight-brown/90 marker:text-midnight-brown/50">
                      @for (item of bloco.itens; track $index) {
                        <li><ng-container *ngTemplateOutlet="trechosTpl; context: { $implicit: item }" /></li>
                      }
                    </ul>
                  }
                }
              }
            }

            <footer class="assinatura-carta pt-10 mt-2 border-t border-midnight-brown/20 text-midnight-brown">
              <p class="text-sm md:text-base italic text-midnight-brown/75 mb-8">Atenciosamente,</p>
              <div class="flex flex-col items-end gap-1 pr-1 md:pr-4">
                <span class="font-medieval text-2xl md:text-3xl font-semibold tracking-wide text-midnight-brown">DTavern</span>
                <span class="text-xs md:text-sm text-midnight-brown/65 uppercase tracking-[0.2em]">A taverna digital</span>
                <span class="mt-6 block h-px w-40 bg-gradient-to-r from-transparent via-midnight-brown/40 to-midnight-brown/70" aria-hidden="true"></span>
              </div>
            </footer>
          </article>

          <p class="mt-8 text-center">
            <a routerLink="/" class="text-candlelight-gold hover:text-scroll-beige text-sm font-medium transition-colors">
              ← Voltar ao início
            </a>
          </p>
        </div>
      </main>

      <app-rodape />
    </div>

    <!-- Em uma linha só: quebras entre os trechos virariam espaços no texto (ex.: "link ."). -->
    <ng-template #trechosTpl let-trechos>@for (t of trechos; track $index) {@if (t.link) {@if (t.link.startsWith('/')) {<a [routerLink]="t.link" class="underline hover:text-midnight-brown">{{ t.texto }}</a>} @else {<a [href]="t.link" target="_blank" rel="noopener" class="underline hover:text-midnight-brown">{{ t.texto }}</a>}} @else if (t.negrito) {<strong>{{ t.texto }}</strong>} @else {{{ t.texto }}}}</ng-template>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .pergaminho {
        background-image: linear-gradient(
          180deg,
          rgba(255, 255, 255, 0.14) 0%,
          transparent 35%,
          transparent 65%,
          rgba(28, 15, 10, 0.06) 100%
        );
      }
    `
  ]
})
export class PaginaDocumentoLegalComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private documentosLegaisService = inject(DocumentosLegaisService);

  readonly slug: string = this.route.snapshot.data['slug'];
  readonly titulo: string = this.route.snapshot.data['titulo'] ?? '';
  readonly introducao: string | undefined = this.route.snapshot.data['introducao'];

  documento = signal<DocumentoLegal | null>(null);
  blocos = signal<BlocoDocumento[]>([]);
  carregando = signal(true);
  erro = signal<string | null>(null);

  ngOnInit(): void {
    this.documentosLegaisService.documento(this.slug).subscribe({
      next: (doc) => {
        this.documento.set(doc);
        this.blocos.set(blocosDoDocumento(doc.texto));
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set('Não foi possível carregar este documento agora. Tente novamente em instantes.');
        this.carregando.set(false);
      }
    });
  }

  vigencia(doc: DocumentoLegal): string {
    return dataVigenciaFormatada(doc.dataVigencia);
  }
}
