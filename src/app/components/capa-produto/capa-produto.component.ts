import { Component, computed, input } from '@angular/core';
import { objectPosition, PosicaoImagem } from '../../models/identidade-loja';
import { AjusteCapa } from '../../models/produto-gestao';

/**
 * Capa do produto respeitando o ajuste do artesao: INTEIRA (sem corte, com a propria imagem
 * desfocada ao fundo) ou PREENCHER (cobre o quadro na posicao escolhida). O quadro e de quem usa:
 * coloque dentro de um elemento `relative overflow-hidden` com tamanho definido.
 */
@Component({
  selector: 'app-capa-produto',
  standalone: true,
  host: { class: 'block h-full w-full' },
  template: `
    @if (url()) {
      @if (ajuste() === 'INTEIRA') {
        <img [src]="url()" alt="" loading="lazy" decoding="async" class="absolute inset-0 h-full w-full scale-110 object-cover blur-md brightness-75" />
        <img [src]="url()" [alt]="alt()" loading="lazy" decoding="async" class="relative h-full w-full object-contain" />
      } @else {
        <img [src]="url()" [alt]="alt()" loading="lazy" decoding="async" class="h-full w-full object-cover" [style.object-position]="foco()" />
      }
    }
  `
})
export class CapaProdutoComponent {
  url = input.required<string | null>();
  ajuste = input.required<AjusteCapa>();
  posicao = input.required<PosicaoImagem>();
  /** Vazio quando o titulo do produto ja esta ao lado. */
  alt = input('');

  foco = computed(() => objectPosition(this.posicao()));
}
