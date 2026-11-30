import { Component, computed, input, model } from '@angular/core';
import { DocumentoLegal } from '../../models/documento-legal.model';

/**
 * Bloco de aceite dos documentos legais (para cards claros), usado no cadastro e na tela de
 * aceite pedida no login.
 *
 * - Uma caixa obrigatória, nunca pré-marcada, para os Termos de Uso e a Política de PI, com o
 *   compromisso geral de quem vier a vender (texto em destaque).
 * - Logo abaixo, em letra menor: o aviso sobre conteúdo de terceiros e a ciência da Política de
 *   Privacidade (informação, separada do aceite).
 *
 * Os links abrem em nova aba para não perder o que já foi preenchido.
 */
/** Contador para gerar ids únicos por instância do componente. */
let proximaInstancia = 0;

@Component({
  selector: 'app-aceite-documentos',
  standalone: true,
  template: `
    <div class="text-midnight-brown">
      <label class="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          [checked]="aceito()"
          (change)="aceito.set($any($event.target).checked)"
          [disabled]="desabilitado()"
          required
          class="mt-0.5 h-5 w-5 shrink-0 accent-brass-accent cursor-pointer"
          [attr.aria-describedby]="idAviso + (incluiPrivacidade() ? ' ' + idPrivacidade : '')"
        />
        <span class="text-sm leading-relaxed">
          Li e aceito os
          <a [href]="link('termos-uso')" target="_blank" rel="noopener" class="font-medium underline md:hover:text-brass-accent">Termos de Uso</a>
          e a
          <a [href]="link('politica-propriedade-intelectual')" target="_blank" rel="noopener" class="font-medium underline md:hover:text-brass-accent">Política de Propriedade Intelectual</a>
          do DTavern. Se publicar ou vender produtos, comprometo-me a usar apenas conteúdos sobre os quais
          possua os direitos, autorizações ou licenças necessários e a respeitar as condições aplicáveis.
        </span>
      </label>

      <div class="mt-2 pl-8 space-y-1.5 text-xs leading-relaxed text-midnight-brown/70">
        <p [id]="idAviso">
          É proibido publicar ou vender conteúdo que viole direitos autorais, marcas ou licenças de terceiros.
          Produtos podem ser suspensos ou removidos, e contas podem ser suspensas ou encerradas conforme os
          documentos da plataforma.
        </p>
        @if (incluiPrivacidade()) {
          <p [id]="idPrivacidade">
            A
            <a [href]="link('politica-privacidade')" target="_blank" rel="noopener" class="underline md:hover:text-brass-accent">Política de Privacidade</a>
            explica quais dados pessoais tratamos e por quê. {{ textoCiencia() }}
          </p>
        }
        @if (versoes()) {
          <p class="text-midnight-brown/50">{{ versoes() }}</p>
        }
      </div>
    </div>
  `
})
export class AceiteDocumentosComponent {
  /** Ids únicos por instância, para o aria-describedby não colidir se houver dois blocos na página. */
  private readonly instancia = ++proximaInstancia;
  readonly idAviso = `aceite-aviso-${this.instancia}`;
  readonly idPrivacidade = `aceite-privacidade-${this.instancia}`;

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
