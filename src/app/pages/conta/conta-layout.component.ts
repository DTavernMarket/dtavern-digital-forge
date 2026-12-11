import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { BarraNavegacaoComponent } from '../../components/barra-navegacao/barra-navegacao.component';
import { MenuLateralContaComponent } from '../../components/menu-lateral-conta/menu-lateral-conta.component';

@Component({
  selector: 'app-conta-layout',
  standalone: true,
  imports: [RouterModule, BarraNavegacaoComponent, MenuLateralContaComponent],
  template: `
    <div class="min-h-[100svh] bg-gradient-to-br from-midnight-brown via-tavern-wood to-midnight-brown md:bg-fixed">
      <app-barra-navegacao [isFixed]="true" />
      <div class="pt-20">
        <div class="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
          <div class="flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
            <app-menu-lateral-conta />
            <main class="min-w-0 flex-1">
              <router-outlet />
            </main>
          </div>
        </div>
      </div>
    </div>
  `
})
export class ContaLayoutComponent {}
