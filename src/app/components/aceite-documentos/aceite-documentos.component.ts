import { Component, computed, input, model } from '@angular/core';
import { DocumentoLegal } from '../../models/documento-legal.model';

/**
 * Bloco de aceite dos documentos legais, usado no cadastro e na tela de aceite pedida no login.
 *
 * - Uma caixa obrigatória, nunca pré-marcada, para os Termos de Uso e a Política de PI,
 *   com o compromisso geral de quem vier a vender.
 * - Aviso sobre conteúdo de terceiros logo abaixo do aceite.
 * - A Política de Privacidade aparece como ciência (informação), separada do aceite.
 *
 * Os links abrem em nova aba para não perder o que já foi preenchido.
 */
@Component({
  selector: 'app-aceite-documentos',
  standalone: true,
  template: `
    <div class="space-y-3 rounded-lg border border-brass-accent/40 bg-tavern-wood/20 p-3 sm:p-4 text-sm text-scroll-beige">
      <label class="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          [checked]="aceito()"
          (change)="aceito.set($any($event.target).checked)"
          [disabled]="desabilitado()"
          required
          class="mt-1 h-5 w-5 shrink-0 accent-candlelight-gold"
          aria-describedby="aviso-conteudo-terceiros"
        />
        <span class="leading-relaxed">
          Li e aceito os
          <a [href]="link('termos-uso')" target="_blank" rel="noopener" class="text-candlelight-gold underline">Termos de Uso</a>
          e a
          <a [href]="link('politica-propriedade-intelectual')" target="_blank" rel="noopener" class="text-candlelight-gold underline">Política de Propriedade Intelectual</a>
          do DTavern. Se publicar ou vender produtos, comprometo-me a usar apenas conteúdos sobre os quais
          possua os direitos, autorizações ou licenças necessários e a respeitar as condições aplicáveis.
        </span>
      </label>

      <p id="aviso-conteudo-terceiros" class="rounded-md border-l-4 border-candlelight-gold/70 bg-midnight-brown/40 px-3 py-2 text-scroll-beige/85 leading-relaxed">
        É proibido publicar ou vender conteúdo que viole direitos autorais, marcas ou licenças de terceiros.
        Produtos podem ser suspensos ou removidos, e contas podem ser suspensas ou encerradas conforme os
        documentos da plataforma.
      </p>

      @if (incluiPrivacidade()) {
        <p class="text-scroll-beige/75 leading-relaxed">
          A
          <a [href]="link('politica-privacidade')" target="_blank" rel="noopener" class="text-candlelight-gold underline">Política de Privacidade</a>
          explica quais dados pessoais tratamos e por quê. {{ textoCiencia() }}
        </p>
      }

      @if (versoes()) {
        <p class="text-xs text-scroll-beige/55">{{ versoes() }}</p>
      }
    </div>
  `
})
export class AceiteDocumentosComponent {
  /** Versões a aceitar (no cadastro, todas as vigentes; no login, só as pendentes). */
  documentos = input<DocumentoLegal[]>([]);
  /** Texto da ciência da Política de Privacidade. */
  textoCiencia = input('Ao continuar, você declara ter tomado ciência dela.');
  desabilitado = input(false);
  aceito = model(false);

  incluiPrivacidade = computed(
    () => this.documentos().length === 0 || this.documentos().some(d => d.tipo === 'POLITICA_PRIVACIDADE')
  );

  versoes = computed(() =>
    this.documentos()
      .map(d => `${d.titulo}: versão ${d.versao}${d.rascunho ? ' (rascunho)' : ''}`)
      .join(' · ')
  );

  link(slug: string): string {
    return `/${slug}`;
  }
}
