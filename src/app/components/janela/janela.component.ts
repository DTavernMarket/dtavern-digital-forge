import { afterNextRender, Component, ElementRef, input, OnDestroy, output, viewChild } from '@angular/core';

/**
 * Janela modal sobre o <dialog> nativo: prende o foco, fecha com Esc e devolve o foco a quem a
 * abriu. Coloque dentro de um @if: ela abre ao entrar na tela e fecha ao sair.
 */
@Component({
  selector: 'app-janela',
  standalone: true,
  template: `
    <dialog #dialogo class="janela folha" aria-labelledby="titulo-janela" (cancel)="aoPedirParaFechar($event)">
      <div class="p-5 sm:p-7">
        <h2 id="titulo-janela" class="break-words font-medieval text-xl font-bold leading-snug text-tavern-wood">{{ titulo() }}</h2>
        <ng-content />
      </div>
    </dialog>
  `,
  styles: [`
    .janela {
      margin: auto;
      width: calc(100% - 2rem);
      max-width: 32rem;
      max-height: calc(100svh - 2rem);
      overflow-y: auto;
    }

    .janela::backdrop { background: rgba(12, 6, 3, 0.7); }
  `]
})
export class JanelaComponent implements OnDestroy {
  titulo = input.required<string>();
  /** true enquanto uma acao da janela esta em andamento: o Esc nao fecha. */
  ocupada = input(false);
  fechar = output<void>();

  private dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  constructor() {
    afterNextRender(() => this.dialogo().nativeElement.showModal());
  }

  ngOnDestroy() {
    this.dialogo().nativeElement.close();
  }

  aoPedirParaFechar(evento: Event) {
    // Quem fecha e o componente pai (pelo @if), para o estado dele nao ficar defasado.
    evento.preventDefault();
    if (!this.ocupada()) {
      this.fechar.emit();
    }
  }
}
