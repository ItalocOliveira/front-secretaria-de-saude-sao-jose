# AGENTS.md

Guia para agentes de código que trabalham neste repositório. Escrito em pt-BR (idioma do produto e da documentação); comandos, nomes de arquivos e termos técnicos permanecem em inglês.

## Visão geral do projeto

Frontend (SPA) da **Secretaria de Saúde de São José dos Ramos**. A aplicação consome a API descrita em [.docs/api-backend.md](.docs/api-backend.md) e gerencia dois domínios:

- **Usuários** — cadastro/listagem de contas do sistema (`/users`).
- **APACs** — Autorização de Procedimento Ambulatorial de Alta Complexidade (`/apacs`).

Autenticação é via **JWT** (`POST /auth/login`, token válido por 1 hora, enviado no header `Authorization: Bearer <token>`) com controle de acesso por **roles**.

> ⚠️ **A API é um serviço separado** — não vive neste repositório. Seu contrato (endpoints, DTOs, enums, permissões) está em [.docs/api-backend.md](.docs/api-backend.md); use-o como referência de integração, nunca como guia de setup deste projeto. O `README.md` da raiz descreve **este** frontend.

### Stack

| Camada           | Tecnologia                                                               |
| ---------------- | ------------------------------------------------------------------------ |
| Build/dev server | Vite 8 (`@vitejs/plugin-react`)                                          |
| UI               | React 19.2 (`react-dom/client`, StrictMode)                              |
| Linguagem        | TypeScript 6 (strict, `noEmit`)                                          |
| Estilo           | Tailwind CSS v4 (via `@tailwindcss/vite`, sem `tailwind.config.js`)      |
| Componentes      | shadcn/ui — style `base-nova`, primitives **Base UI** (`@base-ui/react`) |
| Ícones           | `lucide-react`                                                           |
| Gráficos         | `recharts` (via `@/components/ui/chart`)                                 |
| Datas            | `date-fns`                                                               |
| Roteamento       | `react-router` 8 (`createBrowserRouter`)                                 |
| Data fetching    | `@tanstack/react-query` 5                                                |
| Package manager  | **pnpm**                                                                 |

**Ainda não definidos** (não assuma que existem; pergunte antes de introduzir): gerenciador de formulários, framework de testes, biblioteca de validação de schema (Zod/Valibot).

### Estrutura de diretórios

```
src/
  main.tsx                    # entry: StrictMode > AppErrorBoundary > ThemeProvider > TooltipProvider > App + Toaster
  App.tsx                     # QueryClientProvider > RouterProvider
  index.css                   # Tailwind v4 + tokens shadcn (@theme inline, :root, .dark)
  vite-env.d.ts               # tipagem de import.meta.env (VITE_API_URL)
  api/                        # camada de rede — nenhum componente chama fetch direto
    client.ts                 # request(), ApiError, base URL, Bearer, timeout, normalização de erro
    auth.ts / apacs.ts / users.ts
  app/
    router.tsx                # createBrowserRouter + guardas + errorElement
    query-client.ts           # QueryClient (staleTime, política de retry)
  components/
    error-boundary.tsx        # RouteErrorBoundary (errorElement) + AppErrorBoundary (classe)
    theme-provider.tsx        # tema light/dark/system, persistido em localStorage, atalho "d"
    auth/                     # require-auth, require-role, home-redirect
    layout/                   # app-shell, app-sidebar, app-header, user-menu
    apacs/                    # componentes da tela de APACs
    ui/                       # componentes shadcn/ui — gerados pela CLI, ver regras abaixo
  hooks/
    use-mobile.ts             # useIsMobile() — breakpoint 768px
    use-session.ts            # sessão reativa (useSyncExternalStore sobre lib/session.ts)
    use-auth.ts / use-apacs.ts / use-users.ts
  lib/
    utils.ts                  # cn() = twMerge(clsx(...))
    apac.ts                   # enums do domínio (const object + union type) e labels
    session.ts                # token em sessionStorage, decode do JWT, store externo
    permissions.ts            # matriz de roles espelhada do contrato
    tenant.ts                 # município (slug) a partir do subdomínio → header X-Tenant
  data/
    apacs-mock.ts             # só o que a API não fornece (municípios, unidades)
  pages/
  assets/
mock/                         # API mockada (json-server + JWT + roles) — `pnpm api:mock`
mockups/                      # protótipos HTML estáticos de referência visual (dashboard-apacs.html)
public/
.docs/
  api-backend.md              # contrato da API backend (serviço externo) — referência de integração
  integracao-api.md           # como o front consome a API: env, decisões e lacunas do contrato
  att-backend/                # comunicados oficiais do backend para o front (AAAA-MM-DD-assunto.md)
.agents/skills/               # skills instaladas (shadcn, migrate-radix-to-base) — não editar à mão
README.md                     # documentação humana deste frontend
```

Documentação complementar (contratos, decisões, referências) vai em `.docs/`. Mantenha o `README.md` da raiz enxuto: stack, como rodar, scripts e links.

## Comandos de setup

```bash
pnpm install          # instala dependências (use pnpm; o lockfile é pnpm-lock.yaml)
cp .env.example .env.local   # VITE_API_URL e API_PROXY_TARGET
pnpm api:mock         # API mockada em http://localhost:3000 (JWT + roles reais)
pnpm dev              # dev server em http://localhost:3001 (HMR)
pnpm build            # tsc -b && vite build  → dist/
pnpm preview          # serve o build de produção
```

Node: use uma versão compatível com Vite 8 (Node 20.19+ / 22.12+).

O front chama `/api/*` e o Vite repassa para `API_PROXY_TARGET` (mock local ou Railway) — mesma origem, então CORS não atrapalha em dev. Detalhes, decisões e o checklist do backend estão em [.docs/integracao-api.md](.docs/integracao-api.md). Credenciais do mock: [mock/README.md](mock/README.md).

## Fluxo de desenvolvimento

### Verificações obrigatórias antes de finalizar qualquer tarefa

```bash
pnpm typecheck        # tsc --noEmit
pnpm lint             # eslint .
pnpm format           # prettier --write "**/*.{ts,tsx}"
```

Rode os três. `pnpm build` já inclui `tsc -b`, então um build quebrado por tipos é erro de código, não de configuração.

### Testes

**Não há framework de testes configurado.** Não existem scripts `test`, nem Vitest/Jest/Playwright instalados, nem arquivos `*.test.ts(x)`.

- Não invente comandos de teste nem afirme que testes passaram.
- Se for necessário adicionar testes, a escolha padrão para esta stack é **Vitest + @testing-library/react + jsdom** (integra com o `vite.config.ts` existente). Confirme com o usuário antes de instalar.
- Convenção sugerida quando adotado: `src/**/*.test.tsx` colocalizado com o componente; comando `pnpm test` / `pnpm test --run`.

Enquanto não houver testes automatizados, valide mudanças de UI rodando `pnpm dev` e verificando o comportamento no navegador (incluindo tema dark — atalho: tecla `d`).

## Estilo de código

### Formatação (Prettier — `.prettierrc`)

Não discuta estilo manualmente; rode `pnpm format`. As regras em vigor:

- **Sem ponto e vírgula** (`semi: false`)
- **Aspas duplas** (`singleQuote: false`)
- `tabWidth: 2`, `printWidth: 120`, `trailingComma: "es5"`, `endOfLine: "lf"`
- `prettier-plugin-tailwindcss` ordena classes automaticamente e também dentro de `cn()` e `cva()`

### TypeScript

`tsconfig.app.json` é estrito. Consequências práticas:

- `strict`, `noUnusedLocals`, `noUnusedParameters` — nada de variáveis/parâmetros não usados (prefixe com `_` só quando a assinatura exigir).
- `verbatimModuleSyntax` — **imports de tipo precisam de `import type`**: `import type { ReactNode } from "react"` ou `import { clsx, type ClassValue } from "clsx"`.
- `erasableSyntaxOnly` — nada de `enum`, `namespace` ou parameter properties. Use `const` objects + union types no lugar de `enum`.
- `noFallthroughCasesInSwitch` — todo `case` precisa de `break`/`return`.
- Evite `any`; prefira `unknown` + narrowing.

### Imports

- Use sempre o alias **`@/`** para código de `src/` (configurado em `vite.config.ts`, `tsconfig.json` e `tsconfig.app.json`). Não use caminhos relativos profundos (`../../lib/utils`).
- Importe direto do módulo — **não crie barrel files** (`index.ts` reexportando tudo). Barrels quebram o tree-shaking e inflam o bundle.
- Importe ícones individualmente de `lucide-react` (`import { SearchIcon } from "lucide-react"`).

### Convenções de arquivos e nomes

- Arquivos: **kebab-case** (`theme-provider.tsx`, `use-mobile.ts`, `alert-dialog.tsx`).
- Componentes: `PascalCase`. Hooks: `useCamelCase` em arquivo `use-*.ts`.
- Um componente "de página/feature" por arquivo; componentes de UI genéricos vão para `src/components/ui/`.
- Este projeto **não usa RSC** (`rsc: false`). **Nunca adicione `"use client"`.**

### ESLint

Flat config (`eslint.config.js`) com `js.recommended`, `typescript-eslint.recommended`, `react-hooks.recommended` e `react-refresh/vite`.

- `react-refresh/only-export-components`: um arquivo de componente não deve exportar não-componentes. Quando um provider precisa exportar o hook junto (caso de `theme-provider.tsx`), o padrão do repo é `/* eslint-disable react-refresh/only-export-components */` no topo — use com parcimônia; prefira separar o hook em outro arquivo.
- Nunca desabilite as regras de `react-hooks` (`exhaustive-deps` incluído) para "fazer funcionar" — corrija a dependência.

## shadcn/ui

Configuração em `components.json`: style `base-nova`, base **`base` (Base UI, não Radix)**, `baseColor: zinc`, `cssVariables: true`, `iconLibrary: lucide`, `rsc: false`.

### CLI

Use **`pnpm dlx shadcn@latest`** (o projeto usa pnpm):

```bash
pnpm dlx shadcn@latest info                  # contexto do projeto + componentes instalados
pnpm dlx shadcn@latest search @shadcn -q "…" # procurar antes de escrever UI custom
pnpm dlx shadcn@latest docs <componente>     # URLs de docs/exemplos — leia antes de usar um componente
pnpm dlx shadcn@latest add <componente>
pnpm dlx shadcn@latest add <componente> --dry-run --diff <arquivo>  # antes de atualizar algo já instalado
```

Regras:

- Todos os ~60 componentes do registry já estão instalados em `src/components/ui/`. **Confira o diretório antes de rodar `add`** — não reinstale.
- **Nunca use `--overwrite` sem aprovação explícita** do usuário; componentes em `ui/` podem ter customizações locais.
- Quando o usuário pedir um bloco/componente sem dizer o registry, **pergunte qual registry** — não assuma `@shadcn`.
- Após adicionar algo de registry de terceiros, revise o arquivo: corrija imports (`@/components/ui/...`), troque ícones para `lucide-react` e valide a composição.
- Base UI usa **`render`** para triggers customizados, **não `asChild`** (isso é Radix). Ao copiar exemplos da internet, converta.

### Regras críticas de composição

- **Formulários**: `FieldGroup` + `Field` + `FieldLabel` + `FieldDescription`. Nunca `div` com `space-y-*` para layout de formulário.
- **Validação**: `data-invalid` no `Field`, `aria-invalid` no controle. Desabilitado: `data-disabled` no `Field`, `disabled` no controle.
- **Itens sempre dentro do Group**: `SelectItem` → `SelectGroup`, `DropdownMenuItem` → `DropdownMenuGroup`, `CommandItem` → `CommandGroup`, `TabsTrigger` → `TabsList`.
- **Dialog/Sheet/Drawer sempre precisam de Title** (`className="sr-only"` se não for visível).
- **Card completo**: `CardHeader`/`CardTitle`/`CardDescription`/`CardContent`/`CardFooter` — não jogue tudo em `CardContent`.
- **`Avatar` sempre com `AvatarFallback`.**
- **Botão com loading**: não existe `isLoading`/`isPending`. Componha `Spinner` + `data-icon` + `disabled`.
- **Use o componente existente** em vez de markup custom: `Alert` para callouts, `Empty` para estados vazios, `Badge` em vez de span estilizado, `Separator` em vez de `<hr>`, `Skeleton` em vez de `animate-pulse` manual.
- **Toast**: este projeto é Base UI — use `import { toast } from "@/components/ui/toast"` e `toast.add({ title, description })`. **Não use `sonner`.**

### Regras de estilo (Tailwind)

- **Cores semânticas sempre**: `bg-background`, `text-muted-foreground`, `bg-primary`, `border-border`. **Nunca** valores crus como `bg-blue-500` ou `text-emerald-600`.
- **Nunca escreva `dark:` para cores** — os tokens em `src/index.css` já resolvem o tema. Ajustes de tema vão no `src/index.css` (blocos `:root` / `.dark`), nunca em um novo arquivo CSS.
- `className` serve para **layout**, não para sobrescrever cor/tipografia de componentes.
- **Sem `space-x-*` / `space-y-*`** → use `flex gap-*` ou `flex flex-col gap-*`.
- **`size-*`** quando largura == altura (`size-10`, não `w-10 h-10`).
- **`truncate`** em vez de `overflow-hidden text-ellipsis whitespace-nowrap`.
- **`cn()`** para classes condicionais — nada de template literals com ternário.
- **Sem `z-index` manual** em overlays (Dialog, Sheet, Popover gerenciam o próprio stacking).
- **Ícones em `Button`**: `data-icon="inline-start"` / `"inline-end"`, **sem classes de tamanho** (`size-4` é errado — o componente dimensiona).

## Boas práticas React (Vercel)

Não há RSC nem SSR aqui — as categorias que importam são **bundle**, **data fetching client-side**, **re-render** e **rendering**.

### Bundle

- Sem barrel imports; importe o módulo direto.
- Componentes pesados (charts/Recharts, calendário, editores, tabelas grandes) devem entrar por `React.lazy()` + `<Suspense>`.
- Carregue módulos só quando a feature for ativada; adie scripts de terceiros para depois da hidratação.

### Data fetching (client)

- Dispare requisições independentes em paralelo com `Promise.all()` — nunca `await` sequencial de coisas que não dependem entre si.
- Deduplique requisições (SWR/TanStack Query quando adotado); não faça o mesmo `fetch` em vários componentes.
- Listeners globais (`scroll`, `resize`) devem ser deduplicados e `{ passive: true }` para scroll.
- `localStorage`: versione o schema, guarde o mínimo, e faça cache da leitura (não leia dentro de render/loop).

### Re-render

- Derive estado **durante o render**, não em `useEffect`. `useEffect` é para sincronizar com sistemas externos.
- Não assine estado que só é usado dentro de callbacks — use ref ou functional `setState`.
- `useState(() => valorCaro)` para inicialização custosa; dependências de efeito devem ser **primitivas**.
- `startTransition` / `useDeferredValue` para updates não urgentes (filtros, busca em listas de APACs).
- **Nunca defina componentes dentro de componentes.**
- Não memoize expressões primitivas triviais — `useMemo` tem custo.

### Rendering

- Ternário em vez de `&&` para render condicional (evita renderizar `0`/`""`).
- Extraia JSX estático para fora do componente.
- `content-visibility` para listas longas.
- Prefira `useTransition` para estado de loading de ações.

## Integração com a API

Contrato em [.docs/api-backend.md](.docs/api-backend.md); como este frontend consome, em [.docs/integracao-api.md](.docs/integracao-api.md) (env, decisões, lacunas). **Mudanças novas da API chegam em [.docs/att-backend/](.docs/att-backend/)** — pasta oficial onde o backend escreve markdowns para o front (um por mudança, `AAAA-MM-DD-assunto.md`); leia os mais recentes antes de mexer numa integração, eles valem sobre documentos mais antigos. Pontos que o código precisa respeitar:

- **Nunca chame `fetch` direto.** Toda requisição passa por `request()` em `src/api/client.ts`, que injeta o `Bearer`, aplica timeout e normaliza o erro em `ApiError`. Endpoints novos viram funções em `src/api/<recurso>.ts` e são consumidos por um hook em `src/hooks/use-<recurso>.ts`.
- **Base URL**: `import.meta.env.VITE_API_URL` (`/api` em dev, via proxy do Vite). Nunca hardcoded. `VITE_*` é inlinada em **build time** — trocar no runtime não tem efeito.
- **Auth**: token JWT em `sessionStorage` via `src/lib/session.ts` (store externo, consumido por `useSession()`). Expira em **1h**, sem refresh. O client limpa o token em `401`, e as guardas de rota reagem sozinhas.
- **Município (multi-tenant)**: comunicado [2026-11-12-subdominio-por-municipio](.docs/att-backend/2026-11-12-subdominio-por-municipio.md). O município vem do subdomínio `<municipio>.<uf>.icosaude.com.br` (`TENANT_SLUG` em `src/lib/tenant.ts`; `VITE_TENANT_SLUG` força um em previews) e vai no header `X-Tenant` de **toda** chamada via `request()` — nunca nas URLs do R2, e nunca `X-Tenant: ""` (sem município, sem header). **Sem município no endereço (`www`, `localhost`, previews sem a env) o app mostra só a `LandingPage` (`src/pages/landing-page.tsx`), sem router e sem nenhuma chamada à API** — comunicado [2026-11-12-landing-sem-municipio](.docs/att-backend/2026-11-12-landing-sem-municipio.md); a landing é neutra (nada de São José além do link de transição `TRANSITION_TENANT`). `TenantGate` (`src/components/auth/tenant-gate.tsx`) valida com `GET /auth/tenant` antes de qualquer tela; rede/5xx não bloqueia, e o `useTenant` precisa manter `retryOnMount: false` — sem ele a API em `500` vira spinner infinito no login (incidentes em [.docs/chamados/](.docs/chamados/), 16/11 e 24/11) (`404` → "Município não encontrado"; `active: false` → "Acesso suspenso", comunicado [2026-11-13-municipio-suspenso](.docs/att-backend/2026-11-13-municipio-suspenso.md) — o `queryClient` revalida o município em todo `401`/`403` para a tela trocar sem F5); o nome exibido vem de `useTenantName()` (`src/hooks/use-tenant.ts`) — **não** hardcode "São José dos Ramos" em tela. As logos também vêm do `GET /auth/tenant` (`logos.prefeitura`/`logos.secretaria`, comunicado [2026-11-16-logos-municipio](.docs/att-backend/2026-11-16-logos-municipio.md)): URLs assinadas do R2 que expiram em 1 h, `null` = sem logo. Exiba sempre por `TenantLogo` (`src/components/tenant-logo.tsx`), que pede o município de novo quando a imagem falha (uma vez) e cai no `fallback` — hoje no login (marca d'água e rodapé) e no cabeçalho do PDF do relatório. **Não** use `public/logo_prefeitura.png`/`logo_secretaria.png` em tela (são de São José; só o mock os serve como logos). Para limpar o cache em login/logout use `clearKeepingTenant`, não `queryClient.clear()`. Contas são por prefeitura (mesmo CPF pode existir em várias); `401` "Sessão de outro município" é um `401` comum. O token fica no `sessionStorage` (separado por subdomínio) — não mova para cookie compartilhado. Em dev, abra `http://saojosedosramos.pb.localhost:3001`.
- **Roles**: use `src/lib/permissions.ts` (`canAccessApacs`, `canManageUsers`, `homeRouteFor`) em vez de repetir a matriz. Rotas são protegidas por `RequireAuth` + `RequireRole`; a sidebar esconde o que o perfil não alcança. A matriz segue [.docs/temp/PERMISSOES.md](.docs/temp/PERMISSOES.md): `DEV`, `DIRETOR`, `SECRETARIO`, `REGULADOR` e `COORDENADOR` acessam tudo; `RECEPCIONISTA` só cria/lista/edita APACs, cria ofícios (a tela de ofícios mostra só o formulário, sem a lista) e gera relatório — sem usuários, almoxarifado nem exclusão de APAC/ofício. Comunicado [2026-12-01-novos-cargos](.docs/att-backend/2026-12-01-novos-cargos.md): `SETOR_ADMINISTRATIVO` acessa como `COORDENADOR`; `MEDICO`/`ENFERMEIRO` (e `DENTISTA`, comunicado [2026-12-07-cargo-dentista](.docs/att-backend/2026-12-07-cargo-dentista.md)) têm APACs (com exclusão), ofícios e almoxarifado, mas **sem** dashboard, sino/notificações, relatório, usuários e auditoria (caem em `/apacs`). O **dashboard geral** (`/dashboard`, `DashboardPage`) é de `DASHBOARD_ROLES` (todos menos `RECEPCIONISTA`, decisão de produto): o item some da sidebar e a rota é guardada por `RequireRole`. `homeRouteFor()` manda esses perfis para `/dashboard` e a `RECEPCIONISTA` para `/apacs` — continue usando-o em vez de hardcodar a home.
- **Enums de APAC**: `priority` = `URGENTE` | `ELETIVO` (`ELETIVO` era `NORMAL` — renomeado por regra de negócio; rótulo em tela já era "Eletivo", mas o valor enviado no `POST`/`PATCH` precisou acompanhar); `status` = `PENDENTE` → `INSERIDO` → `EM_ANALISE` → `APROVADO` | `CANCELADO` | `NEGADO` → `ENTREGUE` (`INSERIDO` era `AGUARDO`, renomeado no banco — comunicado [2026-11-17-status-aguardo-para-inserido](.docs/att-backend/2026-11-17-status-aguardo-para-inserido.md); `AGUARDO` dá `400`. `EM_ANALISE` ("Em análise", badge `info` azul) é um status novo e aditivo — comunicado [2026-11-17-status-em-analise](.docs/att-backend/2026-11-17-status-em-analise.md). `PENDENTE`, `INSERIDO` e `EM_ANALISE` contam como pendentes (`pendingQueue` do relatório e `urgentApacs` das notificações). As etapas do `ApacFlow` (Cadastro → Documentos → Pendente → Inserido/Análise → Enviada → Aprovada → Finalizada) são um guia de referência, não o status). `status` **não** é enviado na criação. `acs` (Agente Comunitário de Saúde, **obrigatório** em `POST /apacs`) e `procedure` são **códigos** (`SCREAMING_SNAKE_CASE`, imutáveis) de catálogos cadastrados pelo painel admin — comunicado [2026-11-30-acs-procedimentos](.docs/att-backend/2026-11-30-acs-procedimentos.md): ACS por município em `GET /health-agents`, procedimentos globais em `GET /procedures` (`src/api/catalog.ts`, `src/hooks/use-catalog.ts`). **Nunca envie o nome como valor**, sempre o `code` — mandar o texto formatado já quebrou produção. Formulários (`ApacFormRequestStep`, `ApacEditDialog`) usam `ApacAcsSelect` e `ApacProcedureCombobox` (`Combobox` com busca), que listam só `active: true` e, na edição, mantêm (`keep`) o código que a APAC já tem mesmo desativado (a API aceita reenviar o mesmo). Telas que só exibem (tabela, detalhe, revisão, relatório, PDF, sino, dashboard) usam `useCatalogLabels()` (`procedureLabel`/`acsLabel`), que consulta a lista **completa** — nunca o código cru. `APAC_ACS`/`APAC_PROCEDURE` em `src/lib/apac.ts` deixaram de ser a fonte da verdade: ficam só como rótulo de reserva (`fallbackAcsLabel`/`fallbackProcedureLabel`) enquanto a lista carrega; `ApacAcs`/`ApacProcedure` são `string`. Código inválido ou desativado → `400` com mensagem da API. O mock serve os dois catálogos a partir de `ACS_LIST`/`PROCEDURES` (todos ativos, nome derivado do código). Ações `PLATFORM_HEALTH_AGENT_CREATED|UPDATED|DELETED` aparecem na auditoria e no `support` (`src/lib/activity.ts`, `src/lib/support.ts`).
- **ACS e unidades de saúde** (comunicado [2026-12-29-unidades-de-saude](.docs/att-backend/2026-12-29-unidades-de-saude.md); **publique o front depois da API**): cadastro de ACS em `/acs` (`HealthAgentsPage`, `HEALTH_AGENT_MANAGE_ROLES` = acesso total, **sem `TESTER`** por decisão de produto), aberto por atalho no Gerenciamento, sem item na sidebar. `unit` é obrigatória no cadastro; `code` é gerado pela API; excluir ACS com APAC dá `409` (desative). Na APAC, `unit` (código de `GET /health-units`) é preenchida pelo ACS (`useAgentUnit`, `ApacUnitField`); vazio não apaga, e sem unidades o campo some. Criar unidade é só do painel admin e não há `POST /patients`: pedido em [.docs/pedido-backend-unidades-e-pacientes.md](.docs/pedido-backend-unidades-e-pacientes.md).
- **Listagens paginadas**: `GET /apacs`, `/documents`, `/itens` e `/users` devolvem `{ data, pagination }` (máx. 100 por página) e aceitam `page`/`pageSize`/`search`/`status` na query — contrato em [.docs/temp/MUDANCAS_CONTRATO_SEGURANCA.md](.docs/temp/MUDANCAS_CONTRATO_SEGURANCA.md). Use `ListParams`/`toListQuery` (`src/api/pagination.ts`) e `ListPagination` (`src/components/list-pagination.tsx`). **Nunca filtre/conte no array carregado** — ele é só uma página: busca e filtros vão para a API (busca com `useDebouncedValue`), contagens vêm de `POST /reports/apacs` (`countByStatus`). `search` é só por nome; CPF/CNS não vão para a URL. `GET /apacs` aceita também `priority`, `procedure` (código; o filtro por município saiu — comunicado [2026-12-23-apac-filtro-por-procedimento](.docs/att-backend/2026-12-23-apac-filtro-por-procedimento.md); o seletor `ApacProcedureFilter` lista também os desativados) e `startDate`/`endDate` (`YYYY-MM-DD`, dia inteiro no horário da Paraíba, cada um vale sozinho) — conversão em `toApacListFilters` (`src/lib/apac-filters.ts`).
- **Erros e limites**: mensagem = `message ?? error` (normalizado em `request()`); `400`/`413` do validador vêm em inglês e viram mensagem genérica. `429` (rate limit) não é repetido. Campos com limite da API usam `maxLength` de `src/lib/field-limits.ts`. Só `DEV` cria `DEV` (`creatableRolesFor`); CPF repetido em `POST /users` → `409`. `DELETE /users/:id` (comunicados [2026-11-16-lgpd-users-e-pdf-apacs](.docs/att-backend/2026-11-16-lgpd-users-e-pdf-apacs.md), seção 5, e [2026-11-16-dev-acesso-total](.docs/att-backend/2026-11-16-dev-acesso-total.md)) é só de `DEV`/`SECRETARIO` (`USER_DELETE_ROLES`/`canDeleteUser`; só `DEV` exclui `DEV`): lixeira na tabela de `UsersPage` (nunca na própria conta) + `UserDeleteAlert` (`src/components/users/`); `400`/`403`/`409` mostram a mensagem da API no diálogo, `404` vira aviso. `useDeleteUser` invalida usuários e `ACTIVITY_LOGS_QUERY_KEY`.
- **Almoxarifado (estoque e histórico)**: o estoque **só muda por movimentação** (`POST /itens/:id/movements`, `ENTRADA` soma / `SAIDA` subtrai) — `PATCH /itens/:id` ignora `amount`, então `UpdateItemPayload` não tem esse campo e o `ItemEditDialog` mostra a quantidade só para leitura, com atalho para "Registrar entrada/saída" nos detalhes. `amount` é sempre inteiro, de 1 a 1.000.000 na movimentação (`MAX_ITEM_AMOUNT`/`parseItemAmount` em `src/lib/field-limits.ts`; inputs com `step={1}`). O item **nasce zerado** e sem histórico (comunicado [2026-12-24-almoxarifado](.docs/att-backend/2026-12-24-almoxarifado.md)): o cadastro não tem quantidade inicial; "Estoque inicial" só aparece em movimentações antigas. Saídas simultâneas que passem do saldo → `400 "Estoque insuficiente para esta saída."`. **Histórico geral**: aba "Histórico" da `ItensPage` (`ItensHistoryCard`). Não existe endpoint de movimentações do município — `useAllItemMovements` junta o extrato de todos os itens (todas as páginas de `GET /itens`, sob `ITENS_QUERY_KEY`) e filtra por produto/operação e pagina (20) no front; é a exceção consciente à regra de não filtrar o array da página. Itens antigos cujo histórico não fechava com o estoque (cadastrados sem quantidade e ajustados pela edição) recebem da API, uma vez, uma movimentação `"Ajuste de inventário"` com `userId: "SISTEMA"` e sem foto — o extrato a exibe como qualquer outra; nunca trate `userId` como id de usuário válido.
- **Documentos e protocolos** (antigos "Ofícios", `/documents`): comunicado [2026-12-01-tipos-documentos](.docs/att-backend/2026-12-01-tipos-documentos.md). Não existe mais `name`: o `POST` manda `type` (`DOCUMENT_TYPE` em `src/lib/document.ts`, `COMUNICACAO_INTERNA` é a CI) e, só com `OUTRO`, `other_type` (obrigatório nesse caso). **Número e protocolo vêm da API** — contagem por tipo e por ano (todo "Outro" divide a mesma; volta a 1 em janeiro), protocolo `MM`+`AAAA`+número com 5 dígitos — e não são editáveis; o `PATCH` aceita `type`/`other_type`/`note`/`status`, e trocar o tipo renumera (avise na edição). O **protocolo se repete entre tipos**: chave de lista é sempre o `id`. Exiba `identification` (a tabela formata como "Memorando nº 158" via `documentTitle`, e documentos antigos, migrados para `OUTRO` sem número, mostram a `identification` como veio). Indicadores (total/solicitados/atendidos) são `pagination.total` de `GET /documents?pageSize=1` com e sem `status` (`useDocumentsSummary`). `search` da API procura tipo, texto do "Outro", protocolo e número; os filtros `type` (`OUTRO` inclui os antigos), `destination` e `startDate`/`endDate` (dia inteiro no horário da Paraíba, cada um vale sozinho) vão na query — comunicado [2026-12-01-filtros-documentos](.docs/att-backend/2026-12-01-filtros-documentos.md).
- **Foto do item do almoxarifado**: comunicado [2026-11-12-imagem-itens-almoxarifado](.docs/att-backend/2026-11-12-imagem-itens-almoxarifado.md). Mesmo modelo do PDF das APACs: `POST /itens/:id/image/upload-url` → `PUT` direto no R2 (sem `request()`, sem `Authorization`, com `Content-Type: file.type` — a URL não fixa o mime) → **sempre** `POST /itens/:id/image/confirm` (`409` = o arquivo não chegou). Vale também no cadastro: o `POST /itens` devolve a `uploadUrl`, mas sem o `confirm` o item fica `has_image: false`; se o envio falhar, o item já existe — reenvie pelo fluxo de anexar (URL nova), nunca recrie. Quem diz se há foto é **`has_image`**; `image_url` vem sempre em `GET /itens` (404 sem foto) e **não** vem no `PATCH`/`confirm` — por isso `useAttachItemImage` invalida a listagem. Implementado em `attachItemImage` (`src/api/itens.ts`), `useAttachItemImage` (`src/hooks/use-itens.ts`) e `ItemImageUploadButton` (`src/components/itens/`), usado nos detalhes (placeholder + "Adicionar imagem"/"Trocar imagem") e na edição do produto. Foto comprovante de movimentação é **opcional** (comunicado [2026-12-04-comprovante-movimentacao-opcional](.docs/att-backend/2026-12-04-comprovante-movimentacao-opcional.md), que substitui o de 01/12): com arquivo, `POST /itens/:id/movements/upload-url` → `PUT` no R2 → `POST /itens/:id/movements` com o `movementId` (sem `confirm`); sem arquivo, só o `POST` **sem** `movementId` (nunca `""`). Tudo em `useCreateItemMovement`, que reaproveita `movementId`/URL entre tentativas e trata `409` "já foi registrada" como sucesso. Movimentação sem foto recebe depois o comprovante por `POST .../movements/:movementId/image/upload-url` → `PUT` → `.../image/confirm` (`attachMovementImage`/`useAttachMovementImage`, botão `MovementImageUploadButton` no detalhe da movimentação; comprovante não se troca — `409`). Ação de auditoria `ITEM_MOVEMENT_IMAGE_CONFIRMED`. `movements[].has_image: false` = sem comprovante (o `image_url` é um placeholder): o extrato só mostra miniatura com `true`, e cada movimentação abre um detalhe com descrição completa e a foto.
- **Notificações (sino do header)**: `GET /notifications` — contrato em [.docs/att-backend/2026-11-12-notificacoes-e-estoque-minimo.md](.docs/att-backend/2026-11-12-notificacoes-e-estoque-minimo.md). Devolve `total` (badge), `lowStock` (itens com `amount < min_amount`) e `urgentApacs` (APACs `URGENTE` em `PENDENTE`/`INSERIDO`/`EM_ANALISE`), até 10 de cada; não existe "marcar como lida" — o alerta some quando o problema é resolvido. `RECEPCIONISTA` recebe `403`: o sino some e a rota não é chamada (`canSeeNotifications`). Implementado em `src/api/notifications.ts`, `useNotifications` (`src/hooks/use-notifications.ts`, polling de 60 s só com a aba visível) e `NotificationsMenu` (`src/components/layout/`). Mutações de itens e de APACs (`use-itens.ts`/`use-apacs.ts`) invalidam também `NOTIFICATIONS_QUERY_KEY` — mantenha isso em mutações novas que mexam em estoque, `min_amount`, prioridade ou status. Comunicado [2026-12-24-notificacoes-pendencias-apac](.docs/att-backend/2026-12-24-notificacoes-pendencias-apac.md): `apacReviewsToAnswer` (médico) e `apacReviewsToCheck` (Regulação) — só `TESTER` (`null` para os outros), entram no `total`; no modo de teste saem de `sandboxApacReviewNotifications`, e toda mutação do prontuário invalida o sino. Comunicado [2026-12-24-notificacoes-retornos](.docs/att-backend/2026-12-24-notificacoes-retornos.md): `returnsToContact` (recepção; `AGUARDANDO_CONTATO` e `AUSENTE`), mesmas regras; o clique abre Prontuário → Retornos na visão da recepção. O clique leva à tela já filtrada (e abre o detalhe) via **`location.state`** (`ApacsLocationState`/`ItensLocationState`), nunca query string: o nome do paciente não vai para a URL. `min_amount` (quantidade mínima, inteiro 0–1.000.000, `0` = sem alerta) entra no cadastro e — diferente de `amount` — **é editável no `PATCH /itens/:id`**; `isLowStock` (`src/lib/itens.ts`) destaca o item na tabela e no detalhe. Desde o comunicado [2026-11-16-lgpd-users-e-pdf-apacs](.docs/att-backend/2026-11-16-lgpd-users-e-pdf-apacs.md) (seção 3) vem também `support`: ações da plataforma no município (`PLATFORM_TENANT_CREATED`/`USER_CREATED`/`USER_UPDATED`/`USER_PASSWORD_RESET`, por 30 dias, sem "lida"), preenchido só para `DEV`/`SECRETARIO`/`DIRETOR` (`null` para os outros; `DEV` desde o comunicado [2026-11-16-dev-acesso-total](.docs/att-backend/2026-11-16-dev-acesso-total.md)). **Não entra no `total`** nem no sino: aparece no dashboard (faixa `DashboardSupportStrip` + aba "Suporte" do `DashboardAuditCard`), com textos de `describeSupportAction` (`src/lib/support.ts`).
- **Dashboard geral** (`/dashboard`): `DashboardPage` + `src/components/dashboard/`. Só duas fontes, ambas já usadas em outras telas: `useApacsReport({})` (mês atual — mesma chave de cache da tela de APACs) e `useNotifications()` (em cache pelo sino). KPIs, barras por dia e pizza de status (`recharts`, via `React.lazy`), urgentes e estoque baixo (do `/notifications`), movimentação do almoxarifado (do `inventory`), atalhos e o card **Auditoria** (só `AUDIT_ROLES`; para os demais o card nem renderiza) com duas abas: **Município** (últimas 6 ações de `GET /activity-logs` + link para `/auditoria`) e **Suporte** (`support` do `/notifications`). Ordem e cores da pizza em `src/lib/dashboard.ts` (ordem do fluxo, nunca por tamanho; "Entregue" usa o token `--chart-delivered` , "Inserido" o `--chart-inserted` (verde distinto do `--success` de "Aprovado") e "Em análise" o `--info`, todos do `src/index.css`; no `Badge`, "Inserido" é `success` e "Em análise" é `info`). Desenho aprovado em `mockups/dashboard-geral.html`.
- **Auditoria do município** (`GET /activity-logs`): comunicado [2026-11-16-auditoria-municipio](.docs/att-backend/2026-11-16-auditoria-municipio.md). **Só `DEV`, `SECRETARIO` e `DIRETOR`** (`AUDIT_ROLES`/`canSeeAudit`; `DEV` desde o comunicado [2026-11-16-dev-acesso-total](.docs/att-backend/2026-11-16-dev-acesso-total.md)) — os demais recebem `403`, então o item "Auditoria" da sidebar, a rota `/auditoria` (`AuditPage`) e o card do dashboard somem e a rota nem é chamada (`useActivityLogs` fica `enabled: false`). Paginada (`page`/`pageSize` ≤ 100), filtros `action` e `userId` na query (a tela filtra por ação num `Select` agrupado por área e por pessoa ao clicar no nome), mais recentes primeiro, sem IP. `user` é `null` em ações `PLATFORM_*` (autor em `details.platformAdmin`), de usuário excluído (`details.deletedUserId`) e em `LOGIN_FAILED` com CPF desconhecido. Frases e rótulos em `describeActivity`/`ACTIVITY_ACTION_META` (`src/lib/activity.ts`) — o alvo vem só como id ("abriu o PDF de uma APAC"), sem nome de paciente e sem busca por id. Lista em `ActivityLogList` (`src/components/audit/`). Não use `/admin/audit-logs` (é do painel admin). **Filtro por módulo** (comunicado [2026-12-29-auditoria-por-modulo](.docs/att-backend/2026-12-29-auditoria-por-modulo.md); **publique o front depois da API**, que antes ignora o parâmetro): a tela envia `area` (as `ActivityArea` em maiúsculas); a API decide quais ações entram, e trocar de módulo limpa a ação. Não vale em `GET /profile/activity`. Ação nova precisa de rótulo em `ACTIVITY_ACTION_META` e de frase (`SIMPLE_TEXT` ou `case`).
- **Edição e exclusão de APAC**: `PATCH /apacs/:id` (`name`/`acs`/`procedure`/`status`, todos opcionais — envie só o que mudou; é por aqui que a transição de status acontece, não existe endpoint dedicado) e `DELETE /apacs/:id` (204; `404` se o id não existir ou for de outro município — o mesmo vale para itens e ofícios). `cns`, `priority`, `birth_date` e `cpf` não são editáveis por esse endpoint. **Observação (`note`)**, comunicado [2026-12-04-observacao-apac](.docs/att-backend/2026-12-04-observacao-apac.md): opcional, até 2000 (`MAX_TEXT_LENGTH`); no `POST` só vai com texto, no `PATCH` `""` apaga; a resposta omite o campo quando não há observação (`Apac.note` = `null`). Textarea no passo "Solicitação" e no `ApacEditDialog`, exibida no `ApacDetailsDialog`. Implementado em `updateApac`/`deleteApac` (`src/api/apacs.ts`), `useUpdateApac`/`useDeleteApac` (`src/hooks/use-apacs.ts`), `ApacEditDialog`/`ApacDeleteAlert` (`src/components/apacs/`).
- **Relatório de APACs**: `POST /reports/apacs` (só leitura; filtros no corpo — por isso é `POST`). Liberado para todos os perfis (`REPORT_ROLES`); tela em `/relatorios` (`ReportsPage`). Contrato em [.docs/temp/RELATORIO_APACS.md](.docs/temp/RELATORIO_APACS.md). Armadilhas: mande sempre um objeto (`{}` = mês atual — corpo vazio com `Content-Type: application/json` dá 400); período personalizado de no máximo 366 dias (`REPORT_MAX_DAYS`); `startDate`/`endDate` só valem **juntos** e com offset `-03:00` (ver `buildReportRequest` em `src/lib/report.ts`); `period` vem em UTC; `points[].date` (`YYYY-MM-DD`) já é data local — **não** passe por `new Date()`; chaves com 0 não aparecem nos `countBy*`. Implementado em `src/api/reports.ts`, `useApacsReport` (`src/hooks/use-reports.ts`) e `src/components/reports/`. "Exportar PDF" usa a impressão do navegador (`printPage` em `src/lib/print.ts` + `@media print` no `src/index.css` + classes `print:*`), sem lib de PDF — ao mexer no layout da tela, confira a pré-visualização de impressão. A resposta traz também `inventory` (comunicado [2026-11-16-relatorio-almoxarifado](.docs/att-backend/2026-11-16-relatorio-almoxarifado.md)): `null` para quem não acessa o almoxarifado — a seção some; `stock` é o estado atual, `movementsInPeriod` é do período; em `topOutputItems`, `amount` é o estoque atual e `units` o retirado. O inventário completo (`ReportInventoryListCard`) não vem do relatório: `useAllItens` busca **todas** as páginas de `GET /itens` (`listAllItens`, 100 por página, demais páginas em paralelo) só para quem recebe `inventory`; agrupa por tipo e passa a 2 colunas a partir de 25 itens. **Tela e PDF são árvores separadas**: tudo da tela leva `print:hidden` e o papel mostra só o `ReportPrintDocument` (`src/components/reports/report-print-document.tsx`): seções numeradas, cada uma a partir de página nova — APACs → almoxarifado → inventário completo → gráficos. Quebras viram tabelas (`report-print-table.tsx`): **nenhuma é partida** — se não cabe, desce inteira para a próxima folha; até 8 linhas ficam lado a lado. Procedimento (`ownSheet`) começa em folha própria e é fatiado em 30 linhas por folha (`ROWS_PER_SHEET`, "(continuação)" + "linhas 31–60 de N", percentual sobre o total geral, Total só na última fatia). O inventário completo não tem limite por folha: 2 colunas a partir de 25 itens (decisão do usuário). Gráficos do PDF são SVG próprio (`report-print-charts.tsx`), sem `recharts`. O desenho aprovado vive em `mockups/relatorio-pdf.html` (dados fictícios; Ctrl+P no Chrome mostra a paginação real): mude lá primeiro e porte. Mutações de itens invalidam `REPORTS_QUERY_KEY`.
- **Assistente de ajuda (Dona Iquinha)**: comunicado [2026-12-17-assistente-de-ajuda](.docs/att-backend/2026-12-17-assistente-de-ajuda.md). Botão flutuante no `AppShell` (`AssistantWidget`, `src/components/assistant/`), visível em todo módulo e para todo cargo. `GET /assistant/faq` (90 perguntas fixas, sem LLM) é o caminho principal; `POST /assistant/chat` vai a um provedor externo e é o secundário. **Precauções que o código precisa manter**: aviso de dados pessoais sempre visível junto da caixa; limite de 300 caracteres com contador (sem truncar em silêncio); corpo só com `{ role, content }` (nada de cargo, nome, município nem contexto da tela); só as 6 últimas mensagens; conversa só em estado de memória (nunca storage, log, analytics ou cache do React Query com a pergunta); `PERSONAL_DATA` mostra a `message`, mantém o texto na caixa e tira a pergunta do histórico; `429` trava o envio pelo `Retry-After` (`ApiError.retryAfter`); resposta em Markdown é desenhada por `AssistantMarkdown` (nunca HTML cru, links viram texto). O mock (`mock/assistant.mjs`) lê o FAQ de `.docs/rag/faq-icos.md` e responde o chat com texto de exemplo. A ação `ASSISTANT_MESSAGE_BLOCKED` aparece na auditoria (área "Assistente").
- **Perfil do usuário** (`/perfil` e `/perfil/atividade`, `ProfilePage` + `src/components/profile/`): comunicado [2026-12-20-perfil-do-usuario](.docs/att-backend/2026-12-20-perfil-do-usuario.md), todos os cargos, **sem item na sidebar** — o acesso é pelo `UserMenu` (canto superior direito: "Meu perfil" e "Minha atividade"). `GET /auth/me` traz `avatarUrl` (link de 1 h, nunca em storage; `useAuthenticatedUser` renova a cada 45 min), `createdAt` e `nameChangeAvailableAt`; `GET /users` traz `avatarUrl`. Exiba foto sempre por `UserAvatar` (`src/components/user-avatar.tsx`: foto ou iniciais). Nome: `PATCH /profile` (a API grava em maiúsculas, mostre o `name` da resposta; `429` = janela de 72 h). Foto: recorte quadrado no front (`AvatarCropDialog`, JPEG 512×512) → `upload-url` → `PUT` no R2 com o mesmo `Content-Type` (sem `request()`) → `confirm`; **sem botão de remover foto**. Senha: `POST /profile/password` (senha atual errada é `400`, não `401`) devolve um `token` que **precisa substituir** o guardado (`setToken` em `useChangePassword`); as outras sessões caem com `401` "Sessão encerrada" (o client já trata como logout). A abertura de boas-vindas é por _login_ (`loginId` em `src/lib/session.ts`), não por token, para não repetir na troca de senha. "Minha atividade" usa `GET /profile/activity` com `ActivityLogList` e `ActivityActionSelect` (`personal` esconde as ações de suporte). Ações `PROFILE_*` aparecem na auditoria (área "Perfil").
- **Códigos de APAC e de ficha** (`APAC26-4821-K`, `LAB26-4821-K`): comunicado [2026-12-22-codigos-apac-e-ficha-o-que-mudar](.docs/att-backend/2026-12-22-codigos-apac-e-ficha-o-que-mudar.md). Mostre o código, sem "nº" ou "#"; o número antigo só se ele vier vazio (`codeOrNumber`, `src/lib/code.ts`). O filtro por ficha só é enviado com número ou código completo (`isNumberOrCode`; o resto dá `400`). No modo de teste os códigos são fictícios (`sandboxCode`).
- **Regra: recurso que só o `TESTER` acessa não vai para a API** (hoje nenhum módulo está em teste: laboratório e vacinação foram lançados e o `TESTER` não acessa mais nenhum). Todo endpoint/módulo liberado apenas ao `TESTER` (acesso antecipado a features em desenvolvimento — comunicado [2026-12-17-cargo-tester-acesso-vacinacao](.docs/att-backend/2026-12-17-cargo-tester-acesso-vacinacao.md)) roda em **modo de teste**: nenhuma ação (leitura que gere auditoria, criação, edição, exclusão) é enviada à API, e tudo fica no **`sessionStorage`** (nunca `localStorage`), preso ao login atual para sumir ao fechar a aba, sair ou expirar a sessão. Implemente assim: uma lista `<MODULO>_SANDBOX_ROLES` em `src/lib/permissions.ts`, um módulo `src/lib/<modulo>-sandbox.ts` que responde as mesmas rotas e formatos do contrato, e o desvio dentro do `call()` do módulo em `src/api/` (`isXSandbox()` → resposta local). Alertas que dependem do dado (sino) também são calculados localmente. CPF/CNS e outros identificadores sensíveis são validados e **descartados**, nunca gravados. Mostre o aviso de "Modo de teste" com a opção de restaurar os dados de exemplo (`SandboxNotice`). O `TESTER` enxerga **apenas** os módulos em desenvolvimento: não entra em nenhuma lista de acesso dos módulos já lançados (APACs, ofícios, almoxarifado, relatório, dashboard, usuários, auditoria), o menu mostra só o módulo em teste, `homeRouteFor` o leva para ele e o sino só traz o grupo dele. No lançamento do módulo, esvazie a lista de sandbox e inclua os demais cargos nas listas de acesso. Referência: Vacinação infantil (`src/lib/vaccination-sandbox.ts`).
- **Conta de teste não chama a API** (`API_BLOCKED_ROLES`): `request()` recusa com `403` tudo que não seja login, `/auth/me` e `/auth/tenant`; perfil e assistente têm resposta local (`src/lib/account-sandbox.ts`). Tela nova alcançável pelo `TESTER` precisa de resposta de teste, e `fetch` direto (R2) só depois de uma URL que veio dessa resposta. O login em si continua indo à API e entra na auditoria. O **Guia do fluxo** (`/guia`, `ProntuarioGuidePage`, `PRONTUARIO_GUIDE_ROLES`) é temporário.
- **Prontuário e pendências de APAC** (`/prontuario`, `ProntuarioPage` + `src/components/prontuario/`): comunicado [2026-12-21-prontuario-guia-de-implementacao](.docs/att-backend/2026-12-21-prontuario-guia-de-implementacao.md) e os três contratos ao lado. **Só `TESTER`** (`PRONTUARIO_ROLES`/`canUseProntuario`) e em **modo de teste** (`PRONTUARIO_SANDBOX_ROLES`, `src/lib/prontuario-sandbox.ts`). Cada novidade fica no módulo dela: **Prontuário** tem as telas do médico (Exames, com laudo `open` → prévia → `loaded`, análise e evolução; Pendências de APACs, com `read` só depois de a solicitação aparecer); **APACs** ganha "Encaminhar ao médico" e o histórico no detalhe (`ApacDoctorSection`) e a página Pendências (`/apacs/pendencias`); **Laboratório** ganha o avatar do solicitante no laudo (`RequesterStatus`). Tudo novo é gated por `canUseProntuario`. Para isso o `TESTER` entra em APACs (`APAC_SANDBOX_ROLES`, `src/lib/apac-sandbox.ts`) e no laboratório (`LABORATORY_SANDBOX_ROLES`), **sempre em modo de teste**; os três armazenamentos se ligam (ficha do laboratório → fila do médico → avatar). O filtro por documento vai na query (`document`), como o contrato define. Nada de texto clínico em `localStorage`, URL ou log.
- **Prontuário global** (`/prontuario/pacientes`, `PatientsTab`): comunicado [2026-12-29-prontuario-global-linha-do-tempo](.docs/att-backend/2026-12-29-prontuario-global-linha-do-tempo.md). **Só `TESTER`**, em modo de teste. Todo médico vê qualquer paciente do município: busca por `POST /prontuario/patients/search` (o texto pode ser CPF/CNS: nunca na URL nem na chave do cache), ficha e linha do tempo (`PatientRecordView`, `TimelineEntry`) com filtro por tipo e período. A linha do tempo não traz texto clínico: só `LAUDO` e `EVOLUCAO` são abertos por ela; os demais mostram o resumo. Qualquer laudo liberado pode ser aberto e analisado (a fila de Exames continua só com os do solicitante); a conversa com o laboratório some quando a API recusa (`hideWhenRefused`). Evolução com `mine: false` é só leitura: sem editar, concluir nem retificar.
- **Esclarecimento do laudo** (médico ↔ laboratório): comunicado [2026-12-22-prontuario-esclarecimento-do-laudo](.docs/att-backend/2026-12-22-prontuario-esclarecimento-do-laudo.md). **Só `TESTER`** (`REPORT_MESSAGES_ROLES`/`canUseReportMessages`), em modo de teste nos dois lados. A conversa é por **versão** do laudo (`ReportThread`): no diálogo do laudo (Prontuário), no card do laudo e em "Perguntas de médicos" (Laudos). Sem editar/apagar; `closed` esconde o envio; `messageId` se repete no reenvio; não é tempo real (abrir ou "Atualizar"). A pergunta fica em "Perguntas de médicos" até ser **respondida** (o contrato lista só as não lidas — pendente com o backend). Mensagens invalidam só conversa, perguntas e a fila do médico — nunca o detalhe da ficha (leitura auditada).
- **CPF no laboratório** (comunicado [2026-12-22-laboratorio-cpf-obrigatorio](.docs/att-backend/2026-12-22-laboratorio-cpf-obrigatorio.md)): o formulário da ficha exige CPF (vai em `document`); `cns` é opcional e só vai quando preenchido. A API ainda aceita CNS em `document` para quem já tem ficha, mas a tela não usa esse caminho.
- **Nomes de pessoas sem acento** (comunicado [2026-12-23-nomes-sem-acento](.docs/att-backend/2026-12-23-nomes-sem-acento.md)): a API grava e devolve sem acento e sem "ç" os nomes de pacientes, solicitantes do laboratório, crianças, responsáveis, profissionais e usuários (itens, vacinas, ACS, procedimentos e textos livres não mudam). Envie como foi digitado e, depois de salvar, mostre o nome **devolvido**. Comparação de nomes no front usa `samePersonName` (`src/lib/names.ts`; `sameText` mantém o acento, para município); mock e modo de teste gravam com `stripAccents`.
- **Ficha do paciente** (comunicados [2026-12-22-apac-cpf-ou-cns](.docs/att-backend/2026-12-22-apac-cpf-ou-cns.md) e [2026-12-22-ficha-do-paciente](.docs/att-backend/2026-12-22-ficha-do-paciente.md)): a ficha é a fonte do nome, CPF e CNS. `Apac.patientId` é `null` nas APACs sem vínculo; editar o nome de uma APAC vinculada corrige a ficha (a tela avisa). `409` "…mas com outro nome" mantém o formulário preenchido. Consultar/corrigir a ficha (`PatientRecordButton`, `src/components/patients/`) é **só `TESTER`** (`PATIENT_RECORD_ROLES`), em modo de teste (`src/lib/patient-sandbox.ts`, CPF/CNS só em memória). A busca é `POST`, por `useMutation`: CPF/CNS nunca em URL, chave de query ou storage.
- **Município do paciente na APAC** (decisão do usuário): o cadastro assume o município do tenant e tem "Paciente não é de {tenant}?" para digitar outro (`otherMunicipality`, `src/lib/apac-form.ts`). O `POST /apacs` envia `municipality`, gravado no paciente só se ele for novo ou ainda não tiver (comunicado [2026-12-22-apac-cpf-ou-cns](.docs/att-backend/2026-12-22-apac-cpf-ou-cns.md)). Resposta com outro município = mantido o do cadastro: a tela **só avisa, nunca corrige automaticamente** (nem para `TESTER`). A edição não tem município (`PATCH` ignora). Data de nascimento diferente da ficha → `409`.
- **Retornos** (comunicado [2026-12-22-prontuario-retornos](.docs/att-backend/2026-12-22-prontuario-retornos.md)): **só `TESTER`**, em modo de teste (`src/lib/returns-sandbox.ts`). **Prontuário → Retornos** (`/prontuario/retornos`) é a lista com filtros, dos dois lados (quem tem os dois acessos escolhe em "Ver como"; é nela que se acha quem está "Aguardando contato"); o calendário fica **só** em **Prontuário → Agendamentos** (`/prontuario/agendamentos`, `RETURN_RECEPTION_ROLES`; `/retornos` redireciona). `reason` é clínico e só o médico vê; `notes` a recepção lê (o formulário avisa). O pedido tem **Local** no padrão da ficha do laboratório ("Na unidade" com o nome dela, ou "Em domicílio"), e o local se corrige por "Editar local" nos dois lados (`PATCH .../address`, com `version`). Ficha e retorno compartilham `src/lib/address.ts` (tipos e limites) e `AddressFields` — comunicado [2026-12-24-endereco-ficha-e-retorno-resposta](.docs/att-backend/2026-12-24-endereco-ficha-e-retorno-resposta.md), PR 109 da API (publique o front junto). Na ficha, "Editar local" só em `ABERTO`; fichas antigas vêm com `visit: null` e só o texto `address`. `requestId` é um por formulário; toda mudança manda a `version` da tela.
- **Laboratório** (`/laboratorio`, `LaboratoryPage` + `src/components/laboratory/`): comunicado [2026-12-17-modulo-laboratorio](.docs/att-backend/2026-12-17-modulo-laboratorio.md). **Lançado**: o acesso segue os grupos de rotas da API, em `src/lib/permissions.ts` — `LABORATORY_ROLES` (Ficha: acesso total + `COORDENADOR_LABORATORIO`, `RECEPCIONISTA`, `BIOQUIMICO`, `BIOMEDICO`, `TECNICO_LABORATORIO`, `AUXILIAR_LABORATORIO`), `LABORATORY_CONFIG_ROLES`, `LABORATORY_REPORT_ROLES` (Laudos), `LABORATORY_STOCK_ROLES`, `LABORATORY_RELEASE_ROLES` e `LABORATORY_OVERBOOK_ROLES` (os dois últimos **fora** do acesso total). `useLabAccess()` (`src/hooks/use-laboratory-access.ts`) traz os booleans por grupo; botões e abas que o cargo não alcança somem, as páginas Catálogo/Estoque/Equipamentos têm `roles` em `src/lib/laboratory-sections.ts` (menu e rota) e a API continua autoridade (`403`). Os cinco cargos do laboratório ficam em `creatableRolesFor`, mas **fora** de `ALL_ROLES` (que alimenta APACs e ofícios). Telas por rota filha, com os nomes do menu (`src/lib/laboratory-sections.ts`): **Fichas** (`fichas`), **Agendamentos** (`agendamentos`, calendário + visitas do dia + horários), **Laudos** (`laudos`, antes "Resultados de exames": lista pela situação do laudo, com o próximo passo em cada linha — `OrderReportAction`; "Ver laudo" abre o PDF direto quando há um só liberado), **Almoxarifado** (`almoxarifado`, abas Insumos e lotes / Equipamentos) e o **Catálogo** (`catalogo`, escondido do menu e aberto por botão em Fichas, que fica marcada). Design alinhado ao protótipo do Matheus (branch `codex/novos-modulos-icos`), sem usar o código dele. Estoque: indicadores (`StockStats`, entradas/saídas dos últimos 7 dias somando todas as páginas de `/stock/history`) e o olho de cada insumo abre `LabStockItemDialog` (saldo, lotes e extrato). Clicar na linha do insumo também abre o detalhe. Editar o nome e excluir insumo/equipamento (`LABORATORY_MANAGE_ROLES`) e o alerta `labLowStock` no sino (`LABORATORY_ALERT_ROLES`) são **só `TESTER`** (comunicado 2026-12-24-almoxarifado); exclusão só sem histórico. O `labInventory` do relatório não foi implementado: o `TESTER` não tem a tela de relatório. **O almoxarifado do laboratório é diferente do geral de propósito** (decisão do usuário): não os iguale. A situação da ficha só muda pela tela **Editar ficha** (`OrderEditDialog`, aberta pelo lápis da lista ou pelo botão do detalhe), numa lista que desabilita as mudanças que a API não aceita — mesmo padrão da edição de APAC. Pontos que o código mantém: o detalhe da ficha e o link do PDF só são pedidos no clique (cada abertura é auditada; `useLabOrder` tem `staleTime: Infinity`); `409` de "mudou" recarrega o módulo (`useReloadOnConflict`); conferência do laudo = abrir o PDF, SHA-256 hex minúsculo dos bytes e `reports/loaded` antes de liberar (`useOpenLabReport`); envio = `reports` → `PUT` com `Content-Type: application/pdf` → `reports/confirm`. O sino não tem grupo do laboratório (o comunicado não define). O modo de teste (`src/lib/laboratory-sandbox.ts`, `LABORATORY_SANDBOX_ROLES`, hoje vazia) segue no código para uma futura trava de teste. Comunicado [2026-12-17-numeros-sequenciais-por-municipio](.docs/att-backend/2026-12-17-numeros-sequenciais-por-municipio.md): `protocol_number`/`number` agora são por município — nunca use o número como identificador (use o `id`).
- **Vacinação infantil**: **lançada**. A aba Crianças filtra por idade (`minAgeMonths`/`maxAgeMonths`, faixas em `CHILD_AGE_RANGES` — comunicado [2026-12-23-vacinacao-filtro-por-idade](.docs/att-backend/2026-12-23-vacinacao-filtro-por-idade.md)). `VACCINATION_ROLES` = `DEV`, `DIRETOR`, `SECRETARIO`, `COORDENADOR`, `MEDICO`, `ENFERMEIRO`; editam o calendário/vacinas só `DIRETOR`, `COORDENADOR`, `SECRETARIO`; corrigem aplicação `DEV` e esses três. `MEDICO`/`ENFERMEIRO` voltaram ao `GET /notifications` (grupos `lowStock`/`urgentApacs` vêm `null` para eles; `vaccination` vem `null` para `REGULADOR` e `SETOR_ADMINISTRATIVO` — trate `null`). O modo de teste (`src/lib/vaccination-sandbox.ts`, `VACCINATION_SANDBOX_ROLES`, hoje vazia) segue no código como referência.
- **Endpoints ainda não implementados no backend** (busca por id): não construa telas que dependam disso sem confirmar com o usuário. O mock responde a algumas rotas que a API real não tem — não assuma que funcionar contra o mock prova que funciona contra o backend.
- **Anexo de PDF**: contrato em [.docs/temp/CONTRATO_PDF_APACS.md](.docs/temp/CONTRATO_PDF_APACS.md). O backend não recebe o arquivo: o front faz um `PUT` **direto** para uma presigned URL do Cloudflare R2 (15 min), com `Content-Type: application/pdf` (obrigatório — a URL é assinada com ele), sem `Authorization` e sem passar por `request()`. A URL vem do `POST /apacs` (`{ apac, uploadUrl }`) ou de `POST /apacs/:id/pdf/upload-url` (APAC já cadastrada; substitui o PDF anterior). Depois do `PUT`, **sempre** chame `POST /apacs/:id/pdf/confirm` — sem ele a APAC fica com `has_pdf: false`; `409` = o arquivo não chegou. Tudo isso está em `attachApacPdf` (`src/api/apacs.ts`) / `useAttachApacPdf` (`src/hooks/use-apacs.ts`); a ação "Anexar/Substituir PDF" fica no `ApacEditDialog`. Se o envio falhar depois do `POST /apacs`, a APAC **já foi criada** — não repita o `POST`; reenvie com uma `uploadUrl` nova. O `PUT` precisa de CORS configurado **no R2** (não na API) — sem isso o preflight falha e aparece como erro genérico de rede.
- **Visualizar PDF**: comunicado [2026-11-16-lgpd-users-e-pdf-apacs](.docs/att-backend/2026-11-16-lgpd-users-e-pdf-apacs.md), seções 2 e 4. O link do PDF é pedido **no clique**: `POST /apacs/:id/pdf/download-url` → `{ downloadUrl }` (5 min; `404` APAC inexistente, `409` sem PDF). Cada chamada grava `APAC_PDF_VIEWED` (quem abriu e quando) no registro de atividade do município — por isso **nunca** use o `pdf_url` que `GET /apacs` ainda devolve: abrir por ele não fica registrado e a API vai removê-lo (`ApacDto`/`Apac` já não têm o campo). Quem diz se há PDF é `hasPdf`. Todo "Ver PDF" de APAC usa `useOpenApacPdf` (`src/hooks/use-apacs.ts`): `open(id)` abre a aba **no próprio clique** (senão o navegador bloqueia o pop-up depois do `await`), pede a URL e redireciona a aba; `pendingId` alimenta o `Spinner` do botão; `404`/`409` recarregam a listagem. Ofícios e imagens de itens seguem com o `pdf_url`/`image_url` da listagem (1h). **Não** construa viewer, download ou impressão próprios. `GET`/`POST /users` não devolvem mais `cpf_encrypted` (nenhuma forma de CPF em `UserDto`).
- **Campos fora do contrato** (nº da APAC, SIGTAP, CID, médico, unidade): não os adicione a um formulário que faz `POST`. Coletar dado que a API descarta em silêncio é pior que não coletar.

### Dados sensíveis

- CPF e CNS são dados pessoais de saúde. **Nunca** logue-os em `console`, não persista em `localStorage`, e não os inclua em query strings ou URLs.
- **CNS ou CPF** (comunicado [2026-12-11-apac-cns-ou-cpf](.docs/att-backend/2026-12-11-apac-cns-ou-cpf.md)): o `POST /apacs` exige **pelo menos um** dos dois (só dígitos; CNS = 15, CPF = 11 com dígitos verificadores — `isValidCpf` em `src/lib/utils.ts`). `Apac.cns` e `Apac.cpf` podem ser `null` — nunca assuma que existem. O formulário valida em `getStepErrors` (`identity`/`cns`/`cpf`).
- `GET /apacs`, `POST /apacs` e `PATCH /apacs/:id` devolvem `cns`/`cpf` em **texto puro** (não são mais criptografados). Fazem parte do view model `Apac` e aparecem no `ApacDetailsDialog` (exibição sob demanda, ao abrir o detalhe de uma APAC) — mas continuam dado pessoal de saúde: não devem ir para a tabela, a busca da listagem, log, `localStorage` ou query string. O `PATCH` de edição não os altera.
- **Nunca exiba nem logue `ApiError.details`** — a API não manda mais `details` nos `500`, mas o corpo do erro continua sendo dado de fora. Nas telas, use só `error.message`, que já é normalizado.
- O token JWT vive em `sessionStorage` (decisão registrada em [.docs/integracao-api.md](.docs/integracao-api.md)); logout limpa o storage e o cache do React Query. As claims expostas pelo `useSession()` omitem o `cpf` presente no payload do JWT.
- Nunca commite `.env` com valores reais. `.env.example` é versionado; `.env*` está no `.gitignore`.

## Diretrizes de Pull Request

- Formato do título: `tipo: descrição curta` (convenção do histórico: `chore: setup webapp`, `feat:`, `fix:`, `refactor:`, `docs:`).
- Antes de commitar, rode e deixe verde: `pnpm typecheck`, `pnpm lint`, `pnpm format`.
- Commits em português, imperativo, escopo pequeno.
- Não commite `dist/`, `node_modules/` nem `.env`.
- `.agents/` e `skills-lock.json` são gerenciados pela CLI de skills — não edite manualmente.

## Notas e armadilhas comuns

- **`index.html` com `lang="pt-BR"`, `translate="no"` e `notranslate` — não remova.** O Google Tradutor do Chrome reescreve o DOM e o React quebra com `NotFoundError` em `insertBefore`/`removeChild` (a ação chega na API, mas a tela cai no "Algo deu errado"). Chamado [2026-11-24-tradutor-chrome-quebra-react](.docs/chamados/2026-11-24-tradutor-chrome-quebra-react.md).
- **Porta 3001**, não 3000 — 3000 é da API (real ou `pnpm api:mock`).
- **`DropdownMenuLabel`/`SelectLabel` são `GroupLabel` do Base UI**: fora de um `Group`/`RadioGroup` eles **lançam em runtime**, não degradam. Todo label precisa viver dentro do grupo que nomeia.
- **`SelectValue` renderiza o valor cru**, não o texto do item. Quando `value` difere do label (enums, sentinelas), passe uma função como `children`.
- **`SidebarInset` não tem `min-w-0`**: sem isso, uma tabela larga empurra a página inteira para o scroll horizontal. O mesmo vale para filhos de grid/flex (`*:min-w-0`).
- **Tailwind v4 sem config file**: toda customização de tema vive em `src/index.css` (`@theme inline`, `:root`, `.dark`). Não crie `tailwind.config.js`.
- **Base UI ≠ Radix**: props diferem (`render` vs `asChild`). Existe a skill `migrate-radix-to-base` em `.agents/skills/` se precisar converter código de exemplo.
- **Tema**: `ThemeProvider` alterna com a tecla `d` (ignorada em campos editáveis) e sincroniza entre abas via evento `storage`. Ao adicionar inputs custom, garanta que o alvo seja detectado como editável.
- `mockups/dashboard-apacs.html` é referência visual estática do dashboard — use como guia de layout, não como código a ser portado literalmente.
- `pnpm-workspace.yaml` existe com `packages: []` — **não é um monorepo**; serve apenas para o campo `allowBuilds`.
- O **mock (`mock/`) é mais permissivo que a API real**: responde a rotas apenas previstas (`GET` por id, `PUT`). As listagens já seguem o formato paginado; rate limit, limites de tamanho e multi-tenant **não** são simulados. Funcionar contra o mock não prova que funciona contra o backend — confira o contrato.
