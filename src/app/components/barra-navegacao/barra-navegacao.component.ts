import { Component, signal, inject, Input, HostListener, ViewChild, ElementRef, OnInit, OnDestroy, effect } from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { marcarIntencaoCriarLoja } from '../../models/intencao-criar-loja';
import { LojaPublicaService } from '../../services/loja-publica.service';
import { urlPublicaLoja } from '../../models/loja-publica';
import { copiarTexto } from '../../utils/copiar-texto';
import { Subscription, filter } from 'rxjs';

const ROTULO_COPIAR = 'Copiar link da loja';

@Component({
  selector: 'app-barra-navegacao',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    @if (menuAberto()) {
      <div class="lg:hidden fixed inset-0 z-40 bg-black/60" (click)="fecharMenuMobile()" aria-hidden="true"></div>
    }
    <nav [class]="isFixed ? 'fixed top-0 left-0 right-0 z-50 bg-midnight-brown/90 backdrop-blur-sm border-b border-brass-accent/30' : 'relative z-50 bg-midnight-brown/90 backdrop-blur-sm border-b border-brass-accent/30'">
      <div class="container mx-auto px-4">
        <!-- Container principal: duas colunas iguais (esquerda/direita) para centralizar o meio -->
        <div class="flex items-center py-[0.7rem]">
          <!-- SEÇÃO ESQUERDA: Logo (ocupa espaço para equilibrar) -->
          <div class="flex-1 flex items-center justify-start min-w-0">
            <div class="cursor-pointer flex items-center justify-center" (click)="irParaInicio()">
              <img
                src="assets/images/dtavern/IMAGEOTIPO HORIZONTAL/PRINCIPAL.svg"
                alt="DTavern"
                class="h-8 w-auto object-contain"
              />
            </div>
          </div>

          <!-- SEÇÃO MEIO: Menu (centralizado, só desktop) -->
          <div class="hidden lg:flex flex-none flex-col items-center justify-center px-4">
            <!-- Menu de Navegação -->
            <div class="flex items-center space-x-8">
              <a routerLink="/" routerLinkActive="text-candlelight-gold" class="text-scroll-beige hover:text-candlelight-gold transition-colors font-medium text-sm">
                Início
              </a>
              <a routerLink="/sobre" routerLinkActive="text-candlelight-gold" class="text-scroll-beige hover:text-candlelight-gold transition-colors font-medium text-sm">
                Sobre
              </a>
            </div>
          </div>

          <!-- SEÇÃO DIREITA: Ações (ocupa espaço igual ao da esquerda para manter o centro) -->
          <div class="flex-1 flex items-center justify-end min-w-0 space-x-4">
            <!-- Elementos para usuário logado -->
            <ng-container *ngIf="estaAutenticado()">
              <!-- Perfil -->
              <div class="relative hidden lg:block" #menuPerfilContainer>
                <button 
                  (click)="alternarMenuPerfil()"
                  class="flex items-center space-x-2 px-3 py-2 text-scroll-beige hover:text-candlelight-gold transition-colors rounded-lg hover:bg-tavern-wood/10"
                >
                  @if(photoURL()){
                    <img [src]="photoURL()" alt="Foto de perfil" class="w-10 h-10 rounded-full object-cover">
                  }
                  @else {
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
                    </svg>
                  }
                  <span *ngIf="displayName()" class="font-medium text-sm max-w-[8rem] truncate">
                    {{ displayName() }}
                  </span>
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
                  </svg>
                </button>
                
                <!-- Menu Dropdown -->
                <div 
                  *ngIf="menuPerfilAberto()"
                  class="absolute right-0 mt-2 w-56 bg-midnight-brown/95 border border-brass-accent/40 rounded-lg shadow-xl z-50"
                >
                  <div class="py-2">
                    <button 
                      (click)="irParaMeuPerfil()"
                      class="w-full px-4 py-2 text-left text-scroll-beige hover:bg-tavern-wood/20 transition-colors text-sm"
                    >
                      Meu perfil
                    </button>
                    <button
                      type="button"
                      class="w-full px-4 py-2 text-left text-scroll-beige hover:bg-tavern-wood/20 transition-colors text-sm"
                    >
                      Minha biblioteca
                    </button>
                    <button
                      type="button"
                      (click)="irParaContaLoja()"
                      class="w-full px-4 py-2 text-left text-scroll-beige hover:bg-tavern-wood/20 transition-colors text-sm"
                    >
                      Minha loja
                    </button>
                    @if (enderecoMinhaLoja(); as endereco) {
                      <a
                        [routerLink]="['/artesao', endereco]"
                        (click)="fecharMenuPerfil()"
                        class="block w-full px-4 py-2 text-left text-scroll-beige hover:bg-tavern-wood/20 transition-colors text-sm"
                      >
                        Ver minha loja
                      </a>
                      <button
                        type="button"
                        (click)="copiarLinkDaLoja(endereco)"
                        aria-live="polite"
                        class="w-full px-4 py-2 text-left text-scroll-beige hover:bg-tavern-wood/20 transition-colors text-sm"
                      >
                        {{ rotuloCopiar() }}
                      </button>
                    }
                    
                    <div class="border-t border-brass-accent/30 my-1"></div>
                    <button 
                      (click)="realizarLogout()"
                      class="w-full px-4 py-2 text-left text-scroll-beige hover:bg-tavern-wood/20 transition-colors text-sm"
                    >
                      Sair
                    </button>
                  </div>
                </div>
              </div>
            </ng-container>

            <!-- Elementos para usuário não logado -->
            <ng-container *ngIf="!estaAutenticado()">
              <div class="hidden lg:flex items-center space-x-4">
                <button 
                  (click)="irParaCadastroArtesao()"
                  class="px-4 py-1 text-scroll-beige hover:text-candlelight-gold transition-colors text-sm font-medium"
                >
                  Criar minha loja
                </button>
                <span class="text-scroll-beige/60 text-sm">ou</span>
                <button 
                  (click)="irParaLogin()"
                  class="px-4 py-1 border-2 border-candlelight-gold text-candlelight-gold rounded-lg font-medium hover:bg-candlelight-gold hover:text-tavern-wood transition-all duration-300 text-sm"
                >
                  Fazer login
                </button>
              </div>
            </ng-container>

            <!-- Botão do menu mobile -->
            <button 
              type="button"
              (click)="alternarMenuMobile()"
              class="lg:hidden -mr-2 p-2.5 text-scroll-beige hover:text-candlelight-gold transition-colors"
              [attr.aria-expanded]="menuAberto()"
              aria-controls="menu-mobile"
              [attr.aria-label]="menuAberto() ? 'Fechar menu' : 'Abrir menu'"
            >
              @if (menuAberto()) {
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                </svg>
              } @else {
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/>
                </svg>
              }
            </button>
          </div>
        </div>
      </div>

      <!-- Painel do menu mobile -->
      @if (menuAberto()) {
        <div
          id="menu-mobile"
          class="lg:hidden absolute left-0 right-0 top-full bg-midnight-brown border-b border-brass-accent/30 shadow-2xl max-h-[calc(100dvh-4rem)] overflow-y-auto"
        >
          <div class="container mx-auto px-4 py-4 flex flex-col">
            @if (estaAutenticado()) {
              <div class="flex items-center gap-3 pb-4 mb-2 border-b border-brass-accent/20">
                @if (photoURL()) {
                  <img [src]="photoURL()" alt="Foto de perfil" class="w-10 h-10 rounded-full object-cover flex-shrink-0">
                } @else {
                  <div class="w-10 h-10 rounded-full bg-tavern-wood flex items-center justify-center flex-shrink-0 text-scroll-beige">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
                    </svg>
                  </div>
                }
                @if (displayName()) {
                  <span class="text-scroll-beige font-medium truncate min-w-0">{{ displayName() }}</span>
                }
              </div>
            }

            <a routerLink="/" routerLinkActive="text-candlelight-gold" [routerLinkActiveOptions]="{ exact: true }" class="py-3 text-scroll-beige hover:text-candlelight-gold transition-colors font-medium">
              Início
            </a>
            <a routerLink="/sobre" routerLinkActive="text-candlelight-gold" class="py-3 text-scroll-beige hover:text-candlelight-gold transition-colors font-medium">
              Sobre
            </a>

            @if (estaAutenticado()) {
              <div class="border-t border-brass-accent/20 my-2"></div>
              <button type="button" (click)="irParaMeuPerfil()" class="py-3 text-left text-scroll-beige hover:text-candlelight-gold transition-colors">
                Minha conta
              </button>
              @if (enderecoMinhaLoja(); as endereco) {
                <a routerLink="/conta/loja" class="py-3 text-scroll-beige hover:text-candlelight-gold transition-colors">
                  Minha loja
                </a>
                <a [routerLink]="['/artesao', endereco]" class="py-3 text-scroll-beige hover:text-candlelight-gold transition-colors">
                  Ver minha loja
                </a>
                <button type="button" (click)="copiarLinkDaLoja(endereco)" aria-live="polite" class="py-3 text-left text-scroll-beige hover:text-candlelight-gold transition-colors">
                  {{ rotuloCopiar() }}
                </button>
              }

              <div class="border-t border-brass-accent/20 my-2"></div>
              <button type="button" (click)="realizarLogout()" class="py-3 text-left text-scroll-beige hover:text-candlelight-gold transition-colors">
                Sair
              </button>
            } @else {
              <div class="flex flex-col gap-3 pt-4 mt-2 border-t border-brass-accent/20">
                <button
                  type="button"
                  (click)="irParaLogin()"
                  class="w-full py-3 border-2 border-candlelight-gold text-candlelight-gold rounded-lg font-medium hover:bg-candlelight-gold hover:text-tavern-wood transition-all duration-300"
                >
                  Fazer login
                </button>
                <button
                  type="button"
                  (click)="irParaCadastroArtesao()"
                  class="w-full py-3 text-scroll-beige hover:text-candlelight-gold transition-colors font-medium"
                >
                  Criar minha loja
                </button>
              </div>
            }
          </div>
        </div>
      }
    </nav>
  `,
  styles: [`
    :host {
      display: block;
    }
  `]
})
export class BarraNavegacaoComponent implements OnInit, OnDestroy {
  @Input() isFixed: boolean = true;

  private authService = inject(AuthService);
  private router = inject(Router);
  private document = inject(DOCUMENT);
  private authSubscription?: Subscription;
  private routerSubscription?: Subscription;
  private lojaPublica = inject(LojaPublicaService);
  private minhaLojaSubscription?: Subscription;

  menuAberto = signal(false);
  menuPerfilAberto = signal(false);
  estaAutenticado = signal(false);
  displayName = signal<string | null>(null);
  photoURL = signal<string | null>(null);
  /** Endereco da loja da conta; null enquanto nao se sabe ou se a conta nao tem loja. */
  enderecoMinhaLoja = signal<string | null>(null);
  rotuloCopiar = signal(ROTULO_COPIAR);

  constructor() {
    effect(() => {
      this.document.body.style.overflow = this.menuAberto() ? 'hidden' : '';
    });
  }

  ngOnInit() {
    this.routerSubscription = this.router.events
      .pipe(filter(evento => evento instanceof NavigationEnd))
      .subscribe(() => this.fecharMenuMobile());

    // Observar mudanças no estado de autenticação
    this.authSubscription = this.authService.currentUser$.subscribe(user => {
      this.estaAutenticado.set(user !== null);

      if (user !== null) {
        this.photoURL.set(user.photoURL || null);
        this.displayName.set(user.displayName || user.email || null);
      } else {
        // Limpar informações se não estiver autenticado
        this.displayName.set(null);
        this.enderecoMinhaLoja.set(null);
      }
    });
  }


  ngOnDestroy() {
    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }
    this.routerSubscription?.unsubscribe();
    this.minhaLojaSubscription?.unsubscribe();
    this.document.body.style.overflow = '';
  }

  alternarMenuMobile() {
    this.menuAberto.set(!this.menuAberto());
    if (this.menuAberto()) {
      this.conferirMinhaLoja();
    }
  }

  alternarMenuPerfil() {
    this.menuPerfilAberto.set(!this.menuPerfilAberto());
    if (this.menuPerfilAberto()) {
      this.conferirMinhaLoja();
    }
  }

  /** So ao abrir o menu: assim as paginas publicas nao consultam a loja a cada visita. */
  private conferirMinhaLoja() {
    this.rotuloCopiar.set(ROTULO_COPIAR);
    this.minhaLojaSubscription?.unsubscribe();
    this.minhaLojaSubscription = this.lojaPublica.minhaLojaOuNull()
      .subscribe(loja => this.enderecoMinhaLoja.set(loja?.dominio ?? null));
  }

  async copiarLinkDaLoja(endereco: string) {
    this.rotuloCopiar.set(await copiarTexto(urlPublicaLoja(endereco)) ? 'Link copiado' : 'Não foi possível copiar');
  }

  fecharMenuMobile() {
    this.menuAberto.set(false);
  }

  @HostListener('window:resize')
  fecharMenuMobileEmTelaGrande() {
    if (this.menuAberto() && window.innerWidth >= 1024) {
      this.fecharMenuMobile();
    }
  }

  @HostListener('document:keydown.escape')
  fecharMenusComEsc() {
    this.fecharMenuMobile();
    this.fecharMenuPerfil();
  }

  irParaInicio() {
    this.router.navigate(['/']);
  }

  fecharMenuPerfil() {
    this.menuPerfilAberto.set(false);
  }

  irParaBiblioteca() {
    this.fecharMenuPerfil();
    this.router.navigate(['/biblioteca']);
  }

  realizarLogout() {
    this.authService.logout().subscribe({
      next: () => {
        this.fecharMenuPerfil();
        // Limpar informações do usuário
        this.displayName.set(null);
        this.router.navigate(['/']);
      },
      error: (error) => {
        console.error('Erro ao realizar logout:', error);
        this.fecharMenuPerfil();
      }
    });
  }

  irParaLogin() {
    this.router.navigate(['/login']);
  }

  irParaCadastroArtesao() {
    marcarIntencaoCriarLoja();
    this.router.navigate(['/cadastro'], {
      queryParams: { cadastro: 'artesao' }
    });
  }

  irParaMeuPerfil() {
    this.fecharMenuPerfil();
    this.router.navigate(['/conta']);
  }

  irParaContaLoja() {
    this.fecharMenuPerfil();
    this.router.navigate(['/criar-loja']);
  }

  @ViewChild('menuPerfilContainer') menuPerfilContainer!: ElementRef;

  @HostListener('document:click', ['$event'])
  fecharMenuPerfilAoClicarFora(event: Event) {
    if (this.menuPerfilContainer && this.menuPerfilAberto()) {
      const target = event.target as HTMLElement;
      if (!this.menuPerfilContainer.nativeElement.contains(target)) {
        this.menuPerfilAberto.set(false);
      }
    }
  }

}
