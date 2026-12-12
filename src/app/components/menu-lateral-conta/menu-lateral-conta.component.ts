import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-menu-lateral-conta',
  standalone: true,
  imports: [RouterModule],
  template: `
    <nav aria-label="Conta" class="md:sticky md:top-28 md:w-52 md:shrink-0">
      <ul class="flex gap-1 rounded-xl border border-brass-accent/25 bg-black/15 p-1 md:flex-col md:border-0 md:bg-transparent md:p-0">
        <li class="flex-1 md:flex-none">
          <a
            routerLink="/conta"
            routerLinkActive="ativo"
            [routerLinkActiveOptions]="{ exact: true }"
            class="item-menu"
          >
            Minha conta
          </a>
        </li>
        <li class="flex-1 md:flex-none">
          <a routerLink="/conta/loja" routerLinkActive="ativo" [routerLinkActiveOptions]="{ exact: true }" class="item-menu">Minha loja</a>
        </li>
        <li class="flex-1 md:flex-none">
          <a routerLink="/conta/loja/produtos" routerLinkActive="ativo" class="item-menu">Produtos</a>
        </li>
      </ul>
    </nav>
  `,
  styles: [`
    .item-menu {
      display: flex;
      min-height: 44px;
      align-items: center;
      justify-content: center;
      border-radius: 0.6rem;
      padding: 0.5rem 0.4rem;
      text-align: center;
      font-size: 0.9rem;
      font-weight: 500;
      color: rgba(233, 215, 184, 0.75);
      transition: color 150ms ease, background-color 150ms ease;
    }

    .item-menu:hover {
      color: #ffd36a;
    }

    .item-menu.ativo {
      background: rgba(255, 211, 106, 0.12);
      color: #ffd36a;
    }

    .item-menu:focus-visible {
      outline: 2px solid #c58b3d;
      outline-offset: 2px;
    }

    @media (min-width: 768px) {
      .item-menu {
        justify-content: flex-start;
        border-radius: 0 0.6rem 0.6rem 0;
        border-left: 2px solid rgba(197, 139, 61, 0.25);
        padding: 0.5rem 1rem 0.5rem 1.1rem;
        text-align: left;
      }

      .item-menu.ativo {
        border-left-color: #ffd36a;
      }
    }
  `]
})
export class MenuLateralContaComponent {}
