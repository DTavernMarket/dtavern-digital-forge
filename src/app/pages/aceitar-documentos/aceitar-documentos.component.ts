import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AceiteDocumentosComponent } from '../../components/aceite-documentos/aceite-documentos.component';
import { DocumentoLegal } from '../../models/documento-legal.model';
import { DocumentosLegaisService } from '../../services/documentos-legais.service';
import { AuthService } from '../../services/auth.service';
import { destinoSeguro } from '../../config/aceite-documentos.guard';

/**
 * Aceite bloqueante pedido no login quando a conta não aceitou a versão vigente de algum
 * documento legal (conta anterior aos aceites ou documento atualizado). Registra o aceite com
 * o evento ATUALIZACAO_DOCUMENTO e volta para onde a pessoa ia (returnUrl).
 */
@Component({
  selector: 'app-aceitar-documentos',
  standalone: true,
  imports: [AceiteDocumentosComponent],
  template: `
    <div class="min-h-dvh flex flex-col items-center justify-center bg-tavern-wood p-4">
      <div class="bg-midnight-brown/90 rounded-xl p-5 sm:p-8 max-w-md w-full shadow-2xl text-scroll-beige">
        <h2 class="text-2xl font-medieval font-bold mb-3 text-center">Atualização dos termos</h2>

        @if (carregando()) {
          <p class="text-sm text-scroll-beige/70 text-center">Carregando...</p>
        } @else {
          <p class="text-sm text-scroll-beige/80 leading-relaxed mb-4">
            Para continuar usando o DTavern, confira e aceite a versão atual dos documentos abaixo.
          </p>

          <app-aceite-documentos
            [documentos]="pendentes()"
            [(aceito)]="aceito"
            [desabilitado]="enviando()"
            textoCiencia="Ao continuar, você declara ter tomado ciência da versão atual."
          />

          @if (erro()) {
            <p class="mt-3 text-sm text-red-300" role="alert">{{ erro() }}</p>
          }

          <button
            type="button"
            (click)="aceitar()"
            [disabled]="enviando()"
            class="mt-4 w-full min-h-[44px] px-6 py-3 bg-candlelight-gold text-tavern-wood font-semibold rounded-lg hover:bg-candlelight-gold/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {{ enviando() ? 'Registrando...' : 'Aceitar e continuar' }}
          </button>
          <button
            type="button"
            (click)="sair()"
            class="mt-3 w-full min-h-[44px] px-6 py-2 text-sm text-scroll-beige/70 hover:text-candlelight-gold"
          >
            Agora não, sair da conta
          </button>
        }
      </div>
    </div>
  `
})
export class AceitarDocumentosComponent implements OnInit {
  private documentosLegaisService = inject(DocumentosLegaisService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  pendentes = signal<DocumentoLegal[]>([]);
  aceito = signal(false);
  carregando = signal(true);
  enviando = signal(false);
  erro = signal<string | null>(null);

  private readonly destino = destinoSeguro(this.route.snapshot.queryParamMap.get('returnUrl'));

  ngOnInit(): void {
    this.documentosLegaisService.pendentes().subscribe({
      next: (pendentes) => {
        if (pendentes.length === 0) {
          this.router.navigateByUrl(this.destino);
          return;
        }
        this.pendentes.set(pendentes);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set('Não foi possível carregar os documentos. Recarregue a página.');
        this.carregando.set(false);
      }
    });
  }

  aceitar(): void {
    this.erro.set(null);
    if (!this.aceito()) {
      this.erro.set('Marque que leu e aceita os documentos para continuar.');
      return;
    }
    this.enviando.set(true);
    this.documentosLegaisService.aceitar(this.pendentes().map(d => d.id)).subscribe({
      next: () => this.router.navigateByUrl(this.destino),
      error: (e) => {
        this.erro.set(e?.error?.mensagem ?? 'Não foi possível registrar o aceite. Tente novamente.');
        this.enviando.set(false);
      }
    });
  }

  sair(): void {
    this.authService.logout().subscribe({ next: () => this.router.navigate(['/']) });
  }
}
