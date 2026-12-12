import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PosicaoImagem } from '../../models/identidade-loja';
import { AjusteCapa, extensaoArquivo, formatarPreco, formatarTamanho } from '../../models/produto-gestao';
import { CapaProdutoComponent } from '../capa-produto/capa-produto.component';

/** O que a pagina do produto mostra ao comprador. Nunca inclui o arquivo em si nem a URL dele. */
export interface FichaProduto {
  nome: string;
  nomeLoja: string;
  dominioLoja: string;
  descricao: string | null;
  preco: number | null;
  nomeCategoria: string | null;
  sistemasCompativeis: string[];
  capa: { url: string | null } | null;
  ajusteCapa: AjusteCapa;
  posicaoCapa: PosicaoImagem;
  arquivo: { nomeArquivo: string; tamanhoBytes: number } | null;
}

/**
 * Conteudo da pagina do produto como o comprador ve. Hoje serve a previa do artesao (F1.4); a
 * pagina publica (F1.5) usa o mesmo componente e poe o botao Comprar no <ng-content>.
 */
@Component({
  selector: 'app-ficha-produto',
  standalone: true,
  imports: [RouterLink, CapaProdutoComponent],
  template: `
    <article class="grid gap-8 text-scroll-beige md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-10">
      <div class="relative aspect-[4/3] w-full self-start overflow-hidden rounded-lg border-b-4 border-brass-accent bg-black/25">
        @if (produto().capa?.url) {
          <app-capa-produto [url]="produto().capa!.url" [ajuste]="produto().ajusteCapa" [posicao]="produto().posicaoCapa" [alt]="'Capa de ' + produto().nome" />
        } @else {
          <p class="flex h-full items-center justify-center text-sm text-scroll-beige/60">Sem capa</p>
        }
      </div>

      <div class="min-w-0">
        <h1 class="break-words font-medieval text-2xl font-bold leading-tight sm:text-3xl">{{ produto().nome }}</h1>
        <p class="mt-2 text-sm text-scroll-beige/80">
          por <a [routerLink]="['/artesao', produto().dominioLoja]" class="font-semibold text-candlelight-gold underline-offset-4 hover:underline">{{ produto().nomeLoja }}</a>
        </p>
        <p class="mt-5 text-3xl font-bold tabular-nums text-candlelight-gold">{{ preco() }}</p>

        <ng-content />

        <dl class="mt-6 space-y-3 border-t border-brass-accent/40 pt-5 text-sm">
          @for (linha of detalhes(); track linha.nome) {
            <div class="flex gap-3">
              <dt class="w-24 shrink-0 text-scroll-beige/65">{{ linha.nome }}</dt>
              <dd class="min-w-0 break-words">{{ linha.valor }}</dd>
            </div>
          }
        </dl>
        <p class="mt-4 text-xs leading-relaxed text-scroll-beige/65">
          A compatibilidade com um sistema não significa licença nem endosso de quem é dono dele.
        </p>
      </div>

      <section class="md:col-span-2" aria-labelledby="titulo-descricao">
        <h2 id="titulo-descricao" class="font-medieval text-xl font-bold text-candlelight-gold">Descrição</h2>
        <p class="mt-3 max-w-prose whitespace-pre-line break-words leading-relaxed text-scroll-beige/90">{{ produto().descricao || 'Sem descrição.' }}</p>
      </section>
    </article>
  `
})
export class FichaProdutoComponent {
  produto = input.required<FichaProduto>();

  preco = computed(() => {
    const preco = this.produto().preco;
    return preco === null ? 'Sem preço' : preco === 0 ? 'Grátis' : formatarPreco(preco);
  });

  detalhes = computed(() => {
    const { nomeCategoria, sistemasCompativeis, arquivo } = this.produto();
    return [
      { nome: 'Categoria', valor: nomeCategoria },
      { nome: 'Sistemas', valor: sistemasCompativeis.join(', ') },
      { nome: 'Arquivo', valor: arquivo && `${extensaoArquivo(arquivo.nomeArquivo).toUpperCase()}, ${formatarTamanho(arquivo.tamanhoBytes)}` },
    ].filter(linha => linha.valor);
  });
}
