import { Component } from '@angular/core';

/** Corrente: simbolo de "copiar link". Decorativo; o nome da acao fica no botao que o envolve. */
@Component({
  selector: 'app-icone-link',
  standalone: true,
  template: `
    <svg class="h-6 w-6" viewBox="0 0 512 512" fill="none" stroke="currentColor" stroke-width="36" stroke-linecap="round" aria-hidden="true">
      <path d="M154 356 120 376A70 70 0 0 1 50 254L210 162A70 70 0 0 1 280 283" />
      <path d="M357 157 392 136A70 70 0 0 1 462 258L302 350A70 70 0 0 1 232 229" />
    </svg>
  `
})
export class IconeLinkComponent {}
