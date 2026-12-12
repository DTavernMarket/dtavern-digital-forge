import { Routes } from '@angular/router';
import { PaginaInicialComponent } from './pages/pagina-inicial/pagina-inicial.component';
import { PaginaSobreComponent } from './pages/pagina-sobre/pagina-sobre.component';
import { PaginaDocumentoLegalComponent } from './pages/pagina-documento-legal/pagina-documento-legal.component';
import { AceitarDocumentosComponent } from './pages/aceitar-documentos/aceitar-documentos.component';
import { PaginaEmDesenvolvimentoComponent } from './pages/pagina-em-desenvolvimento/pagina-em-desenvolvimento.component';
import { LoginComponent } from './pages/login/login.component';
import { CadastroComponent } from './pages/cadastro/cadastro.component';
import { ConfirmarContaComponent } from './pages/confirmar-conta/confirmar-conta.component';
import { RecuperarSenhaComponent } from './pages/recuperar-senha/recuperar-senha.component';
import { RedefinirSenhaComponent } from './pages/redefinir-senha/redefinir-senha.component';
import { ContaComponent } from './pages/conta/conta.component';
import { ContaLayoutComponent } from './pages/conta/conta-layout.component';
import { MinhaLojaComponent } from './pages/conta/minha-loja.component';
import { ProdutosComponent } from './pages/conta/produtos.component';
import { ProdutoFormComponent } from './pages/conta/produto-form.component';
import { CriarLojaComponent } from './pages/criar-loja/criar-loja.component';
import { authGuard } from './config/auth.guard';
import { aceiteDocumentosGuard } from './config/aceite-documentos.guard';
import { emailConfirmadoGuard } from './config/email-confirmado.guard';
import { lojaOwnerGuard } from './config/loja-owner.guard';

export const routes: Routes = [
  { path: '', component: PaginaInicialComponent },
  { path: 'sobre', component: PaginaSobreComponent },
  // Documentos legais: texto e versão vêm do backend (tabela documento_legal)
  {
    path: 'termos-uso',
    component: PaginaDocumentoLegalComponent,
    data: { slug: 'termos-uso', titulo: 'Termos de Uso', introducao: 'Bem-vindo(a) ao DTavern.' }
  },
  {
    path: 'politica-propriedade-intelectual',
    component: PaginaDocumentoLegalComponent,
    data: { slug: 'politica-propriedade-intelectual', titulo: 'Política de Propriedade Intelectual', introducao: 'Respeito a quem cria.' }
  },
  {
    path: 'politica-privacidade',
    component: PaginaDocumentoLegalComponent,
    data: { slug: 'politica-privacidade', titulo: 'Política de Privacidade', introducao: 'Transparência no tratamento de dados.' }
  },
  { path: 'login', component: LoginComponent },
  { path: 'cadastro', component: CadastroComponent },
  { path: 'confirmar-conta', component: ConfirmarContaComponent },
  { path: 'recuperar-senha', component: RecuperarSenhaComponent },
  { path: 'redefinir-senha', component: RedefinirSenhaComponent },
  { path: 'aceitar-documentos', component: AceitarDocumentosComponent, canActivate: [authGuard] },
  // F1.2: pagina publica da loja (sem login)
  { path: 'artesao/:endereco', loadComponent: () => import('./pages/pagina-loja/pagina-loja.component').then(m => m.PaginaLojaComponent) },
  { path: 'criar-loja', component: CriarLojaComponent, canActivate: [authGuard, emailConfirmadoGuard, aceiteDocumentosGuard] },
  // F1.4: previa do produto, com a cara da pagina publica (por isso fora do layout da conta)
  {
    path: 'conta/loja/produtos/:id/previa',
    loadComponent: () => import('./pages/conta/previa-produto.component').then(m => m.PreviaProdutoComponent),
    canActivate: [authGuard, aceiteDocumentosGuard, lojaOwnerGuard]
  },
  {
    path: 'conta',
    component: ContaLayoutComponent,
    canActivate: [authGuard, aceiteDocumentosGuard],
    children: [
      { path: '', component: ContaComponent },
      { path: 'loja', component: MinhaLojaComponent },
      // F1.3 e F1.4: gestao de produtos (so o dono da loja ativa)
      { path: 'loja/produtos', component: ProdutosComponent, canActivate: [lojaOwnerGuard] },
      { path: 'loja/produtos/novo', component: ProdutoFormComponent, canActivate: [lojaOwnerGuard] },
      { path: 'loja/produtos/:id/editar', component: ProdutoFormComponent, canActivate: [lojaOwnerGuard] }
    ]
  },
  { path: 'em-desenvolvimento', component: PaginaEmDesenvolvimentoComponent },
  { path: '**', redirectTo: 'em-desenvolvimento' }
];
