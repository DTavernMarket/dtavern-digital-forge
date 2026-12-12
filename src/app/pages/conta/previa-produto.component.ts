import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, EMPTY, switchMap } from 'rxjs';
import { BarraNavegacaoComponent } from '../../components/barra-navegacao/barra-navegacao.component';
import { FichaProdutoComponent } from '../../components/ficha-produto/ficha-produto.component';
import { ProdutoGestao, StatusProduto } from '../../models/produto-gestao';
import { GestaoProdutoService } from '../../services/gestao-produto.service';

const AVISOS: Record<StatusProduto, string> = {
  RASCUNHO: 'Este produto é um rascunho e ainda não aparece na sua loja.',
  PUBLICADO: 'Este produto está publicado na sua loja.',
  DESATIVADO: 'Este produto está desativado e não aparece na sua loja.',
};

/** Previa da pagina do produto (F1.4), em /conta/loja/produtos/:id/previa. So o dono abre. */
@Component({
  selector: 'app-previa-produto',
  standalone: true,
  imports: [RouterLink, BarraNavegacaoComponent, FichaProdutoComponent],
  template: `
    <div class="min-h-[100svh] bg-gradient-to-b from-midnight-brown via-tavern-wood to-midnight-brown">
      <app-barra-navegacao [isFixed]="true" />
      <main class="mx-auto w-full max-w-6xl px-4 pb-20 pt-24 sm:px-6">
        <div class="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg bg-candlelight-gold px-4 py-3 text-tavern-wood sm:px-5" role="note">
          <p class="min-w-0 text-sm">
            <strong>Prévia: só você vê esta página.</strong>
            @if (produto(); as p) { {{ avisos[p.status] }} }
          </p>
          <div class="flex flex-wrap gap-x-5 text-sm font-semibold">
            @if (produto(); as p) {
              <a [routerLink]="['/conta/loja/produtos', p.id, 'editar']" class="inline-flex min-h-[44px] items-center underline underline-offset-4">Editar</a>
            }
            <a routerLink="/conta/loja/produtos" class="inline-flex min-h-[44px] items-center underline underline-offset-4">Voltar para produtos</a>
          </div>
        </div>

        @if (produto(); as p) {
          <app-ficha-produto [produto]="p" />
        } @else if (erro()) {
          <p class="text-scroll-beige" role="alert">{{ erro() }}</p>
        } @else {
          <p class="text-scroll-beige/80" role="status">Carregando a prévia...</p>
        }
      </main>
    </div>
  `
})
export class PreviaProdutoComponent {
  private gestao = inject(GestaoProdutoService);

  readonly avisos = AVISOS;
  produto = signal<ProdutoGestao | null>(null);
  erro = signal('');

  constructor() {
    inject(ActivatedRoute).paramMap.pipe(
      switchMap(params => this.gestao.buscar(Number(params.get('id'))).pipe(
        catchError((erro: HttpErrorResponse) => {
          this.erro.set(erro.status === 403 ? 'Este produto é de outra loja.'
            : erro.status === 404 ? 'Produto não encontrado.'
              : 'A prévia não carregou. Recarregue a página.');
          return EMPTY;
        })
      )),
      takeUntilDestroyed()
    ).subscribe(produto => this.produto.set(produto));
  }
}
