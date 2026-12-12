import { Component, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { DeclaracaoMarcada, TextoDeclaracao } from '../../models/produto-gestao';
import { GestaoProdutoService } from '../../services/gestao-produto.service';
import { JanelaComponent } from '../janela/janela.component';

/**
 * Declaracao de titularidade (F1.4), pedida ao publicar e ao mudar arquivo, titulo ou descricao de
 * um produto publicado. O texto e a versao vem da API, e a caixa nunca vem marcada.
 */
@Component({
  selector: 'app-janela-declaracao',
  standalone: true,
  imports: [JanelaComponent, RouterLink],
  template: `
    <app-janela [titulo]="titulo()" [ocupada]="ocupada()" (fechar)="cancelar.emit()">
      <p class="mt-2 text-sm leading-relaxed text-midnight-brown/80">{{ explicacao() }}</p>

      @if (texto(); as declaracao) {
        <label class="mt-5 flex cursor-pointer items-start gap-3 rounded-lg border border-brass-accent/50 bg-white/50 p-4">
          <input type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-tavern-wood" [checked]="marcada()" [disabled]="ocupada()"
                 (change)="marcada.set($any($event.target).checked)" />
          <span class="text-sm leading-relaxed">{{ declaracao.texto }}</span>
        </label>
        <p class="ajuda">
          A declaração fica registrada com a data e a versão do texto. Veja a
          <a routerLink="/politica-propriedade-intelectual" target="_blank" class="underline underline-offset-2">Política de Propriedade Intelectual</a>.
        </p>
      } @else if (falhou()) {
        <div class="mt-5" role="alert">
          <p class="aviso-erro">O texto da declaração não carregou.</p>
          <button type="button" class="botao-secundario mt-3" (click)="carregar()">Tentar de novo</button>
        </div>
      } @else {
        <div class="campo-skeleton mt-5 h-28 rounded-lg" role="status"><span class="sr-only">Carregando a declaração</span></div>
      }

      @if (erro()) {
        <p class="aviso-erro mt-4" role="alert">{{ erro() }}</p>
      }

      <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" class="botao-secundario" [disabled]="ocupada()" (click)="cancelar.emit()">Cancelar</button>
        <button type="button" class="botao-principal" [disabled]="!texto() || !marcada() || ocupada()" (click)="aoConfirmar()">
          {{ ocupada() ? rotuloOcupada() : rotuloConfirmar() }}
        </button>
      </div>
    </app-janela>
  `
})
export class JanelaDeclaracaoComponent implements OnInit {
  private gestao = inject(GestaoProdutoService);
  private destroyRef = inject(DestroyRef);

  titulo = input.required<string>();
  explicacao = input.required<string>();
  rotuloConfirmar = input.required<string>();
  rotuloOcupada = input('Enviando...');
  ocupada = input(false);
  erro = input('');
  confirmar = output<DeclaracaoMarcada>();
  cancelar = output<void>();

  texto = signal<TextoDeclaracao | null>(null);
  falhou = signal(false);
  marcada = signal(false);

  ngOnInit() {
    this.carregar();
  }

  carregar() {
    this.falhou.set(false);
    this.gestao.regras().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: regras => this.texto.set(regras.declaracaoTitularidade),
      error: () => this.falhou.set(true)
    });
  }

  aoConfirmar() {
    const texto = this.texto();
    if (texto && this.marcada()) {
      this.confirmar.emit({ aceita: true, versao: texto.versao });
    }
  }
}
