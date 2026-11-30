# dtavern-digital-forge - Frontend (Angular)

SPA do marketplace DTavern. Consome a API Quarkus em `dtavern-server`.

## Stack e padroes

- **Angular 20.3** com componentes **standalone** (sem NgModules) e **bootstrap** via
  `bootstrapApplication` (`src/main.ts`).
- **Change detection zoneless** (`provideZonelessChangeDetection`); use **signals** para estado.
- **HTTP** com `withFetch()` + interceptor funcional. Templates em sua maioria **inline** (poucos `.html`/`.css` por componente).
- **Estilo:** Tailwind CSS 3.4 (tema medieval/taverna - cores `tavern-wood`, `candlelight-gold`,
  etc. em `tailwind.config.js`); CSS global em `src/styles.css`. **PrimeNG** esta instalado, mas
  nenhuma pagina atual usa (o unico uso era a `pagina-explorar`, removida).
- **Auth:** Firebase (email/senha). Token JWT mantido **so em memoria** (BehaviorSubject), nao em localStorage.

## Como rodar

```bash
ng serve            # dev, porta 4200, aponta para http://localhost:8080/api/v1
ng build            # build de producao
```

Ambientes em `src/environment/`: `environment.ts` (dev), `environment.hml.ts` (homolog),
`environment.prod.ts` (prod). `apiBaseUrl` e `firebaseConfig` vivem ali. Substituicao definida em `angular.json`.

## Estrutura de `src/app/`

```
config/        auth.guard.ts, loja-owner.guard.ts, auth.interceptor.ts, firebase.config.ts
models/        auth, produto, artesao, cliente, venda, pagamento, arquivo-produto, carrinho, firebase-error-handler
services/      auth, artesao, cliente, produto, categoria-produto
pages/         paginas roteaveis (uma pasta por pagina)
components/    componentes reutilizaveis (navbar, rodape, hero, dialogs, inputs, etc.)
app.routes.ts  definicao de rotas
app.config.ts  providers globais (router, http, interceptor, zoneless)
```

> Guards e interceptors ficam em `config/` (nao ha pastas `guards/`/`interceptors/`).

## Rotas (`app.routes.ts`)

| Rota | Componente | Guard |
|------|------------|-------|
| `` | `PaginaInicialComponent` | - |
| `sobre` | pagina institucional | - |
| `termos-uso`, `politica-propriedade-intelectual`, `politica-privacidade` | `PaginaDocumentoLegalComponent` (texto e versao vem da API; `data.slug` na rota) | - |
| `aceitar-documentos` | `AceitarDocumentosComponent` (aceite bloqueante de versao nova) | `authGuard` |
| `login`, `cadastro`, `confirmar-conta`, `recuperar-senha`, `redefinir-senha` | autenticacao | - |
| `criar-loja` | `CriarLojaComponent` | `authGuard`, `aceiteDocumentosGuard` |
| `conta` (layout `ContaLayoutComponent`) | `ContaComponent`; filho `loja` -> `MinhaLojaComponent` | `authGuard`, `aceiteDocumentosGuard` |
| `em-desenvolvimento` | `PaginaEmDesenvolvimentoComponent` | - |
| `**` | redireciona para `em-desenvolvimento` | - |

> Paginas antigas fora das rotas (`pagina-explorar`, `meu-perfil`, `loja-artesao`, `gerenciar-produtos`,
> `secao-artesoes`, `dialog-editar-loja`) foram removidas junto com a listagem de lojas e o upload de
> foto de perfil/header no backend. Ainda existem links para `/explorar` e `/lojas/:dominio/...`
> que caem em `em-desenvolvimento`.

## Services -> endpoints

| Service | Responsabilidade |
|---------|------------------|
| `auth.service.ts` | Login/logout/reset via Firebase; cadastro (`POST /client/usuarios`, que cria o login no backend; depois entra e envia a confirmacao); estado do usuario (token em memoria) |
| `artesao.service.ts` | Lojas: buscar por dominio, loja da conta (`getMeLoja` = `GET /lojas/me`), criar, editar (`/lojas`, `/client/lojas`) |
| `cliente.service.ts` | Comprador: criar, perfil (`me`), biblioteca (`/clientes`, `/client/clientes`) |
| `produto.service.ts` | Produtos: CRUD, comprar, downloads, upload de arquivos (preview/conteudo) (`/produtos`, `/client/produtos`) |
| `categoria-produto.service.ts` | Lista categorias (`/categorias-produtos`) |
| `documentos-legais.service.ts` | Documentos legais vigentes e aceites (`/client/documentos-legais`, `/usuarios/me/aceites*`) |

## Autenticacao no cliente

1. `firebase.config.ts` inicializa o Firebase; login emite o ID Token (JWT).
2. `auth.service.ts` guarda usuario+token em memoria e expoe `initialized$`. Nao ha roles nem claims:
   se a conta tem loja e o que `GET /lojas/me` responder (200 = tem loja, 404 = nao tem).
3. `auth.interceptor.ts` injeta `Authorization: Bearer <token>` nas requisicoes apos a inicializacao.
4. `auth.guard.ts` protege rotas autenticadas; `loja-owner.guard.ts` consulta `GET /lojas/me` (sem loja -> `/criar-loja`; `:dominio` de outra loja ->
   `/conta/loja`). Guard e so navegacao: quem garante a permissao e o backend (403).
5. **Documentos legais (F0.4):** o cadastro usa `app-aceite-documentos` (caixa nunca pre-marcada) e envia
   os ids das versoes vigentes em `documentosAceitos`. Conta com versao nova pendente vai para
   `/aceitar-documentos` (no login, pelo `aceiteDocumentosGuard` e pelo `aceite-pendente.interceptor`,
   que reage ao 403 `ACEITE_PENDENTE`). **Nao edite o texto dos documentos no front**: ele vem da tabela
   `documento_legal`; versao nova = migration no backend.

## Pegadinhas conhecidas

- `environment.prod.ts` nao define `firebaseConfig`.
- `carrinho.model.ts` parece legado (fluxo atual e compra direta, sem carrinho).

## Responsividade (mobile-first)

- Escreva classes Tailwind **mobile-first**: base = celular (~375px), depois `sm:`/`md:`/`lg:`.
  Paginas devem rodar sem scroll horizontal de 375px a 1280px+.
- **Navbar** (`barra-navegacao`): abaixo de `lg` (1024px) mostra so logo + hamburguer, que abre
  um drawer (`#menu-mobile`) com os links do usuario. Ao adicionar um link no
  dropdown de perfil desktop, adicione tambem no drawer.
- `styles.css` forca `font-size: 16px` em `input`/`select`/`textarea` abaixo de 640px (evita
  zoom automatico no iOS) e aplica `overflow-x: clip` em `html, body`.
- Nao ha regra global de tamanho para `.font-medieval`: cada titulo define seus tamanhos
  responsivos (ex.: `text-2xl sm:text-3xl md:text-4xl`).
- Efeitos de hover ficam em `@media (hover: hover)` (ou `md:hover:`) para nao "grudar" no toque.
- Prefira `svh`/`dvh` a `vh` em alturas de tela cheia; modais usam `max-h-[90svh] overflow-y-auto`
  e botoes empilhados (`flex-col-reverse sm:flex-row`) no mobile.
- `botao-padrao` aceita `[fullWidth]="true"` para ocupar a largura toda.
