import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { Observable, firstValueFrom, isObservable, of } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { emailConfirmadoGuard } from './email-confirmado.guard';

describe('emailConfirmadoGuard', () => {
  let confirmado: boolean;
  let confirmaAoRecarregar: boolean;

  beforeEach(() => {
    confirmado = false;
    confirmaAoRecarregar = false;
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            emailConfirmado: () => confirmado,
            getCurrentUser: () => ({ uid: 'u1', email: 'novo@example.com' }),
            atualizarSessao: () => {
              confirmado = confirmaAoRecarregar;
              return of(undefined);
            }
          }
        }
      ]
    });
  });

  async function executar(): Promise<boolean | UrlTree> {
    const resultado = TestBed.runInInjectionContext(() =>
      emailConfirmadoGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
    return isObservable(resultado)
      ? firstValueFrom(resultado as Observable<boolean | UrlTree>)
      : resultado as boolean | UrlTree;
  }

  it('deixa passar quem já confirmou o e-mail', async () => {
    confirmado = true;
    expect(await executar()).toBeTrue();
  });

  it('leva para /confirmar-conta quem ainda não confirmou', async () => {
    const resultado = await executar();
    const router = TestBed.inject(Router);
    expect(router.serializeUrl(resultado as UrlTree)).toBe('/confirmar-conta?email=novo@example.com');
  });

  it('deixa passar quem confirmou em outra aba (recarrega a sessão)', async () => {
    confirmaAoRecarregar = true;
    expect(await executar()).toBeTrue();
  });
});
