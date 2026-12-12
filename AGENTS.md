# dtavern-digital-forge - Frontend (Angular)

SPA do marketplace DTavern. Consome a API Quarkus em `dtavern-server`.
Visao geral, roadmap e conta de teste no `AGENTS.md` da raiz do monorepo.

## Stack e padroes

- **Angular 20.3** com componentes **standalone** (sem NgModules) e **bootstrap** via
  `bootstrapApplication` (`src/main.ts`).
- **Change detection zoneless** (`provideZonelessChangeDetection`); use **signals** para estado.
- **HTTP** com `withFetch()` + interceptors funcionais (`authInterceptor`, `aceitePendenteInterceptor`,
  registrados em `app.config.ts`). Templates em sua maioria **inline**.
- **Estilo:** Tailwind CSS 3.4 (tema medieval/taverna em `tailwind.config.js`: `tavern-wood`,
  `candlelight-gold`, `brass-accent`, `warm-amber`, `scroll-beige`, `midnight-brown`, `stone-gray`...);
  CSS global em `src/styles.css`. **PrimeNG** esta instalado, mas nenhuma pagina usa.
- **Area da conta** (`/conta`, `/conta/loja`): use as classes globais de `styles.css` (`folha`, `secao-folha`,
  `titulo-secao`, `explicacao-secao`, `rotulo`, `campo`, `ajuda`, `botao-principal`/`-secundario`/`-perigo`,
  `aviso-ok`/`-erro`, `selo`, `campo-skeleton`) em vez de repetir utilitarios: cada pagina e uma folha de
  pergaminho dividida em secoes (titulo a esquerda e campos a direita a partir de `xl`).
- **Auth:** Firebase (email/senha). Token JWT mantido **so em memoria** (BehaviorSubject), nao em localStorage.

## Como rodar e testar

```bash
ng serve                                   # dev, porta 4200, aponta para http://localhost:8080/api/v1
ng build                                   # build de producao
ng test --watch=false --browsers=ChromeHeadless   # o CI roda ng build + este comando
```

Ambientes em `src/environment/`: `environment.ts` (dev, Firebase `dtavern-marketplace`),
`environment.hml.ts` (homolog, Firebase `dtavern-hml`, API no Railway), `environment.prod.ts` (prod).
`apiBaseUrl`, `firebaseConfig` e `siteUrl` (base do link publico da loja; vazio = origem atual) vivem ali; a substituicao por configuracao (`production`, `hml`) esta no `angular.json`.

## Estrutura de `src/app/`

```
config/        auth.guard, email-confirmado.guard, aceite-documentos.guard, loja-owner.guard, auth.interceptor,
               aceite-pendente.interceptor, firebase.config
models/        auth, artesao, loja-publica, produto, documento-legal, dominio-loja, username, intencao-criar-loja,
               firebase-error-handler; legados: cliente, venda, pagamento, carrinho, arquivo-produto
services/      auth, conta, artesao, loja-publica, documentos-legais, categoria-produto; legados: cliente, produto
pages/         paginas (uma pasta por pagina; nem todas estao nas rotas, ver "Codigo legado")
components/    reutilizaveis: barra-navegacao, rodape, menu-lateral-conta, aceite-documentos, botao-padrao,
               input-customizado, select-customizado, dialog-confirmacao, secoes da pagina inicial
app.routes.ts  definicao de rotas
app.config.ts  providers globais (router, http + interceptors, zoneless, animations)
```

> Guards e interceptors ficam em `config/` (nao ha pastas `guards/`/`interceptors/`).

## Rotas (`app.routes.ts`)

| Rota | Componente | Guard |
|------|------------|-------|
| `` | `PaginaInicialComponent` | - |
| `sobre` | `PaginaSobreComponent` | - |
| `termos-uso`, `politica-propriedade-intelectual`, `politica-privacidade` | `PaginaDocumentoLegalComponent` (texto e versao vem da API; `data.slug` na rota) | - |
| `login`, `cadastro`, `confirmar-conta`, `recuperar-senha`, `redefinir-senha` | autenticacao | - |
| `aceitar-documentos` | `AceitarDocumentosComponent` (aceite bloqueante de versao nova) | `authGuard` |
| `criar-loja` | `CriarLojaComponent` | `authGuard`, `emailConfirmadoGuard` (sem e-mail confirmado -> `/confirmar-conta`), `aceiteDocumentosGuard` |
| `conta` (layout `ContaLayoutComponent`) | `ContaComponent`; filho `loja` -> `MinhaLojaComponent` (sem loja, oferece `/criar-loja`; resumo dos produtos) | `authGuard`, `aceiteDocumentosGuard` |
| `conta/loja/produtos/novo`, `conta/loja/produtos/:id/editar` | `ProdutoFormComponent` (rascunho, capa com trocar/reposicionar/remover e ajuste inteira/preencher, arquivo por URL pre-assinada, "falta para publicar") | os de `conta` + `lojaOwnerGuard` |
| `conta/loja/produtos` | `ProdutosComponent` (F1.4: lista, publicar, despublicar, excluir, copiar link) | os de `conta` + `lojaOwnerGuard` |
| `conta/loja/produtos/:id/previa` | `PreviaProdutoComponent` (previa so do dono, fora do layout da conta; usa `components/ficha-produto`, feita para a F1.5 reaproveitar) | `authGuard`, `aceiteDocumentosGuard`, `lojaOwnerGuard` |
| `artesao/:endereco` | `PaginaLojaComponent` (publica: cabecalho, redes e catalogo paginado por `?pagina=`; 404, "em breve" e atalho do dono) | - |
| `em-desenvolvimento` | `PaginaEmDesenvolvimentoComponent` | - |
| `**` | redireciona para `em-desenvolvimento` | - |

Os cards do catalogo apontam para `/artesao/{endereco}/produto/{slug}`; a pagina do produto chega na F1.5
(ate la o link cai em `/em-desenvolvimento`).

## Pre-visualizacao de links (Netlify)

Robos do WhatsApp e do Discord nao executam JavaScript. A edge function
`netlify/edge-functions/pre-visualizacao-loja.ts` (regras puras em `netlify/lib/pre-visualizacao.ts`) atende
`/artesao/:endereco`, consulta a API e escreve titulo, descricao e Open Graph no `index.html`.

- Exige a variavel `DTAVERN_API_URL` no Netlify (escopo Functions, URL ate `/api/v1`), em cada contexto de deploy.
  Sem ela, ou com a API fora do ar, a pagina abre normalmente, so que sem pre-visualizacao da loja.
- Loja inexistente ou inativa responde com status 404.
- A imagem passa pelo Image CDN: host novo de CDN precisa entrar em `[images] remote_images` no `netlify.toml`.
- `ng serve` nao executa a edge function.

## Services -> endpoints

| Service | Responsabilidade |
|---------|------------------|
| `auth.service.ts` | Login/logout/reset via Firebase; cadastro (`POST /client/usuarios`, que cria o login no backend; depois entra e envia a confirmacao); estado do usuario (token em memoria) |
| `conta.service.ts` | Minha conta: `GET/PUT/DELETE /usuarios/me`, `POST /usuarios/email/disponivel`, `POST /usuarios/email/sincronizar` |
| `artesao.service.ts` | Loja: `GET /lojas/me` (`getMeLoja`: 200 = tem loja, 404 = nao tem), `POST /lojas`, `GET /lojas/dominio/disponivel`, `PATCH /lojas/editar-loja`, `PUT/DELETE /lojas/me/{logo|banner}`, `PATCH /lojas/me/{logo|banner}/posicao`, `PUT /lojas/me/links`, `DELETE /lojas/deletar-loja`, `GET /lojas/{dominio}/todos-produtos`; `GET /lojas/vendas` e legado (501) |
| `loja-publica.service.ts` | Pagina publica: `GET /client/lojas/{dominio}` e `/client/lojas/{dominio}/produtos?page&size`; `minhaLojaOuNull()` (so para o atalho do dono e o menu) |
| `documentos-legais.service.ts` | `GET /client/documentos-legais` (+ `/{slug}`), `GET /usuarios/me/aceites-pendentes`, `POST /usuarios/me/aceites` |
| `categoria-produto.service.ts` | `GET /categorias-produtos` |
| `gestao-produto.service.ts` | Gestao de produto pelo dono (F1.3 e F1.4): `publicar`, `despublicar`, `excluir`, regras (inclui o texto da declaracao), criar/salvar rascunho, capa, envio do arquivo (POST `envio` -> PUT direto no bucket por XHR com progresso -> POST `confirmar`), download. `models/produto-gestao.ts` normaliza a resposta (a API omite campos nulos) |
| `produto.service.ts` (legado) | Vitrine antiga, detalhe por nome e compra (`comprarProduto`, 501); o CRUD antigo saiu na F1.3 |
| `cliente.service.ts` (legado) | Biblioteca e pedidos (501) e `/clientes/me` (removido no backend) |

## Autenticacao no cliente

1. `firebase.config.ts` inicializa o Firebase; login emite o ID Token (JWT).
2. `auth.service.ts` guarda usuario+token em memoria e expoe `initialized$`. Nao ha roles nem claims:
   se a conta tem loja e o que `GET /lojas/me` responder.
3. `auth.interceptor.ts` injeta `Authorization: Bearer <token>` **so nas requisicoes para a API**
   (`environment.apiBaseUrl`); URLs pre-assinadas do bucket e CDN nunca recebem o token.
4. `auth.guard.ts` protege rotas autenticadas. Guard e so navegacao: quem garante a permissao e o
   backend (403 `ACESSO_NEGADO`). `loja-owner.guard.ts` (sem loja -> `/criar-loja`) protege as rotas de gestao de produto.
5. **Documentos legais:** o cadastro usa `app-aceite-documentos` (caixa nunca pre-marcada) e envia
   os ids das versoes vigentes em `documentosAceitos` (em `ACEITE_OBRIGATORIO`, recarrega as versoes).
   Conta com versao nova pendente vai para `/aceitar-documentos` (no login, pelo `aceiteDocumentosGuard`
   e pelo `aceite-pendente.interceptor`, que reage ao 403 `ACEITE_PENDENTE` e guarda a URL de volta).
   **Nao edite o texto dos documentos no front**: ele vem da tabela `documento_legal`; versao nova =
   migration no backend.
6. Quem clica em "criar loja" sem estar logado tem a intencao guardada (`models/intencao-criar-loja.ts`,
   localStorage). O cadastro sempre leva a `/confirmar-conta`; o login depois da confirmacao consome a
   intencao e abre `/criar-loja`. Criar loja exige e-mail confirmado (backend: 403 `EMAIL_NAO_CONFIRMADO`).
7. `AuthService.getCurrentToken()` emite o token atual **uma vez** (`take(1)`): os services montam cada
   requisicao em cima dele. Se voltasse a emitir, toda renovacao do token repetiria requisicoes de telas ja
   fechadas.

## Codigo legado (e quando muda)

Paginas que existem em `pages/` mas **nao estao nas rotas** (usam o contrato antigo; refaca sobre os
endpoints atuais em vez de so religar):

| O que | Fase |
|-------|------|
| `pages/produto-detalhe/` (+ `comprarProduto`, `pagamento.model.ts`) | F1.5 / F2.3 |
| `pages/biblioteca/`, `cliente.service.ts`, `venda.model.ts` | F3.2 |
| `pages/minha-conta-pedidos/` | F3.3 |
| `pages/minha-loja-vendas/`, `artesao.service.ts#listarVendasDaLoja` | F3.4 |
| `pages/onboarding-artesao/` (substituida por `criar-loja`), `pages/pagina-nao-encontrada/`, `carrinho.model.ts`, `cliente.model.ts`, `arquivo-produto.model.ts`, PrimeNG | F5.1 (remover) |

Links que hoje caem em `/em-desenvolvimento`: "Minha biblioteca" da navbar (`/biblioteca`, F3.2), o produto
aberto pelo catalogo da loja (F1.5) e o `/explorar` das paginas legadas.

## Pegadinhas conhecidas

- **Logo e banner:** mostre sempre com `object-fit: cover` + `[style.object-position]="objectPosition(loja.posicaoLogo)"`
  (`models/identidade-loja.ts`). A API guarda so o ponto de foco (0 a 100) definido em "Reposicionar" na Minha loja;
  sem ele, a imagem aparece centralizada e o ajuste do artesao se perde.
- **Declaracao de titularidade:** `components/janela-declaracao` (caixa sempre desmarcada, texto e versao da API).
  E pedida ao publicar e, em produto publicado, ao trocar arquivo, titulo ou descricao (`ofertaMudou`).
  Outras janelas modais: `components/janela` (`<dialog>` nativo, dentro de um `@if`).
- **Capa do produto:** use `components/capa-produto` nas telas de leitura. Respeite `ajusteCapa`. `INTEIRA` = `object-fit: contain` com a propria imagem desfocada
  atras (capas verticais aparecem completas); `PREENCHER` = `object-fit: cover` + `objectPosition(produto.posicaoCapa)`.
  Vale para vitrine, pagina do produto (F1.5) e miniaturas (o `produto-form` tem quadro proprio, por causa do arraste).

- `environment.prod.ts` tem `apiBaseUrl` de exemplo (`api.exemplo.com`) e o Firebase de dev
  (`dtavern-marketplace`). Os dois mudam quando o projeto Firebase de producao for criado (F5.3).
- Rota desconhecida nao da 404: cai em `/em-desenvolvimento`.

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
