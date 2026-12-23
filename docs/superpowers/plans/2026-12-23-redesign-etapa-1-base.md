# Redesign, etapa 1: base — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pôr o ControlHS sobre os tokens, o kit e a casca do design system da HS, com login e telas de apoio novos, sem quebrar as telas que ainda não foram migradas.

**Architecture:** Os tokens e o kit são copiados do HelpHS. Uma rota de layout (`AppLayout`) põe menu, topo e `<main>` em volta das páginas logadas; as páginas antigas entram dentro de `TelaAntiga`, que preserva o visual e o espaçamento delas até a vez de cada uma. Um servidor simulado do Vite permite conferir tudo no navegador sem tocar na API de produção.

**Tech Stack:** React 19, TypeScript, Vite 7, Tailwind 3.4, react-router-dom 6, react-hot-toast, lucide-react, vitest + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-23-redesign-design-system-design.md` (seções 4, 7, 8 e 9). As etapas 2 a 8 terão cada uma o seu plano.

## Global Constraints

- Nenhuma mudança em `backend/`, banco ou contrato da API. Nenhuma dependência nova no `package.json`.
- Origem das cópias: `~/github/HelpHS/frontend`, commit `9f1a1c65`. `design-system/` é cópia sem edição.
- Código, comentários, interface e commits em português do Brasil. Sem emoji na interface.
- Em arquivo migrado: nenhum hexadecimal, `dark:` ou cor crua do Tailwind (`gray-`, `blue-`...); texto de no mínimo 12px (`text-xs`); nada animando em laço além do indicador de carregando; nenhum `window.confirm`, `window.prompt` ou `alert`; nenhum recurso de site externo.
- Medidas da casca: menu 256px (`md:w-64`), recolhido 72px (`md:w-[72px]`), topo 64px (`h-16`), `<main>` com `p-4 md:p-6`.
- Contexts de dados continuam carregando só com token. A ordem dos providers em `main.tsx` não muda nesta etapa.
- **Nunca abrir `npm run dev` para testar**: ele fala com a API de produção. Usar `npm run dev:simulado` (Tarefa 1).
- Repositório público: nada de senha, IP ou dado de pessoa; dados simulados são inventados. `git add` por caminho, nunca `-A`.
- Todo commit termina com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Commit na `main`; push só no fim da etapa (Tarefa 6). Push não publica.
- Comandos rodam de dentro de `frontend/`. "Verificação padrão" = `npx tsc --noEmit -p . && npm test && npm run build`, tudo sem erro (é assim que está hoje, com 12 testes).

## Review Focus

1. Celular com o menu fechado: os links escondidos não podem receber foco do teclado. (Tarefa 4)
2. Quem não é Administrador e digita `/logs`: vê "Acesso negado" dentro da casca, e a página de log não monta. (Tarefa 4)
3. Quem abre um endereço interno sem sessão: vai para o login, sem o menu aparecer. (Tarefa 4)
4. Preferência de tema salva por quem já usa, "dark" ou "light": sobrevive ao login pelos dois caminhos. (Tarefas 2 e 5)
5. Nome de usuário comprido em tela estreita: corta com reticências, sem empurrar o menu do usuário para fora. (Tarefa 4)

## Arquivos

| Arquivo (em `frontend/`) | Papel |
|---|---|
| `simulado/servidor.ts`, `simulado/dados.ts` | API de mentira para o navegador local |
| `src/design-system/**` | Tokens e fontes, cópia |
| `tailwind.config.js`, `src/styles/index.css` | Ligam os tokens ao Tailwind; mantêm as cores antigas |
| `src/lib/utils.ts`, `src/components/ui/**` | Kit |
| `src/components/ui/Avisos.tsx` | O único `<Toaster>` |
| `src/lib/navegacao.ts` | Itens e grupos do menu, por perfil |
| `src/components/layout/{AppLayout,Sidebar,Topbar,TelaAntiga}.tsx` | Casca |
| `src/components/layout/MolduraDeEntrada.tsx`, `src/components/LogoMicrosoft.tsx` | Login e volta da Microsoft |
| `src/test/montar.tsx`, `src/test/padroes.test.ts` | Ajuda de teste; trava da seção 7 do desenho |

Saem: `src/components/Header.tsx` e `src/components/Sidebar.tsx`.
`ConfirmDialog`, `SeloDeStatus`, `BarraDeFiltros` e `DecisaoModal` nascem na etapa da primeira tela que os usa (2, 2, 3 e 4).

---

### Task 1: API simulada para conferência local

**Files:**
- Create: `simulado/servidor.ts`, `simulado/dados.ts`
- Modify: `vite.config.ts`, `package.json` (script)
- Test: `simulado/servidor.test.ts`

**Interfaces:**
- Produces: `responder(metodo: string, caminho: string, corpo: unknown, token: string | null): { status: number; corpo: unknown }`; `pluginSimulado(): Plugin`; `npm run dev:simulado` em http://localhost:5174.
- Usuários simulados: `admin` (Administrador), `gerente` (Gerente), `gestor` (Gestor), `usuario` (Usuário), qualquer senha não vazia menos `errada`. O token é `simulado-<username>`.

- [ ] **Step 1: Escrever o teste que falha**

```ts
it('entra e devolve o perfil', () => {
  expect(responder('POST', '/login', { username: 'gestor', password: 'x' }, null))
    .toEqual({ status: 200, corpo: { access_token: 'simulado-gestor', token_type: 'bearer' } });
  const me = responder('GET', '/me', null, 'simulado-gestor');
  expect(me.corpo).toMatchObject({ username: 'gestor', role: { name: 'Gestor' } });
});
it('recusa senha errada e chamada sem token', () => {
  expect(responder('POST', '/login', { username: 'gestor', password: 'errada' }, null).status).toBe(401);
  expect(responder('GET', '/patrimonios/', null, null).status).toBe(401);
});
it.each(['/patrimonios/', '/categorias/', '/setores/', '/users/', '/transferencias/', '/baixas/', '/inventarios/'])(
  '%s devolve lista com itens', (rota) => {
    const r = responder('GET', rota, null, 'simulado-admin');
    expect(r.status).toBe(200);
    expect((r.corpo as unknown[]).length).toBeGreaterThan(0);
  });
it('rota desconhecida responde 404, nunca repassa', () => {
  expect(responder('GET', '/nao-existe', null, 'simulado-admin').status).toBe(404);
});
```

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run simulado`. Esperado: FAIL, `servidor` não existe.

- [ ] **Step 3: Implementar `dados.ts` e `servidor.ts`**

Formato dos dados igual aos schemas de `backend/app/schemas/`. Quantidades: 40 patrimônios, 4 categorias, 4 setores, 12 transferências (pendentes, aprovadas, concluídas e rejeitadas), 6 baixas, 3 inventários. Os caminhos são os de `src/services/controlapi.ts`; o que a tela só lê (detalhe, itens e estatísticas de inventário, anexos, logs) também responde. `/auth/sso/status` responde `{ ativo: true }`, para o botão da Microsoft aparecer. Escrita (POST/PUT/DELETE fora do login) responde 501 `{ detail: 'Simulado: ainda não grava' }`; as etapas seguintes acrescentam o que precisarem.

- [ ] **Step 4: Ligar no Vite**

`vite.config.ts` passa a `defineConfig(({ mode }) => ...)`. Só com `mode === 'simulado'`: entra `pluginSimulado()` (`apply: 'serve'`, middleware em `/simulado`), `define: { 'import.meta.env.VITE_API_URL': '"/simulado"' }`, e **o `proxy` de produção sai**. Script: `"dev:simulado": "vite --mode simulado --port 5174 --strictPort"`.

- [ ] **Step 5: Conferir** — `npx vitest run simulado` passa. Com `npm run dev:simulado` no ar, `curl -s -o /dev/null -w "%{http_code}" http://localhost:5174/simulado/patrimonios/` devolve `401`. Após `npm run build`, `grep -rl "simulado-" dist` não acha nada.

- [ ] **Step 6: Commit** — `test: API simulada para conferir o front sem tocar em produção`

### Task 2: Tokens, Tailwind e tema

**Files:**
- Create: `src/design-system/**`, `src/test/montar.tsx`, `src/design-system.test.ts`, `src/context/ThemeContext.test.tsx`
- Modify: `tailwind.config.js`, `src/styles/index.css`, `src/context/ThemeContext.tsx`, `index.html`, `src/pages/Login.tsx`, `src/pages/AuthCallback.tsx`

**Interfaces:**
- Produces: classes do HelpHS (`bg-surface`, `bg-surface-base`, `text-conteudo`, `text-conteudo-heading`, `text-conteudo-muted`, `border-borda`, `bg-action`, `bg-action-tint`, `bg-tint-*`, `text-on-tint-*`...); `useTheme(): { darkMode: boolean; toggleDarkMode: () => void }`; `montar(el: ReactElement): Promise<{ caixa: HTMLDivElement; desmontar: () => void }>`, com `createRoot` + `act`, no padrão de `AuthCallback.test.tsx`.

- [ ] **Step 1: Escrever os testes que falham**

`src/design-system.test.ts` gera CSS com `postcss([tailwindcss({ ...config, content: [{ raw: classes }] })])` sobre `@tailwind utilities`:

```ts
it('cor de token aceita opacidade', async () => {
  const css = await gerar('bg-action/10');
  expect(css).toContain('color-mix(in srgb, var(--action) calc(0.1 * 100%), transparent)');
});
it('as cores antigas seguem valendo para as telas não migradas', async () => {
  const css = await gerar('bg-darkGray text-lightGray bg-mediumGray border-accentGray');
  for (const c of ['darkGray', 'lightGray', 'mediumGray', 'accentGray']) expect(css).toContain(c);
});
it('o CSS do sistema não redefine token do design system', () => {
  const proprio = semComentarios(ler('src/styles/index.css'));
  for (const t of tokensDeclaradosEm('src/design-system/tokens')) expect(proprio).not.toMatch(new RegExp(`${t}\\s*:`));
});
it('nenhum url() de CSS aponta para fora', () => { /* mesma varredura de ChamadosHS/frontend/src/recursos-externos.test.ts */ });
```

`ThemeContext.test.tsx`:

```tsx
it.each([['dark', true], ['light', false], [null, false]])('tema salvo %s', async (salvo, escuro) => {
  if (salvo) localStorage.setItem('theme', salvo);
  await montar(<ThemeProvider><p>ok</p></ThemeProvider>);
  expect(document.documentElement.classList.contains('dark')).toBe(escuro);
});
```

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/design-system.test.ts src/context`. Esperado: FAIL nos de token e no de redefinição (`--border-color` é redefinido hoje em `.dark`, e isso estragaria as bordas do sistema inteiro).

- [ ] **Step 3: Copiar os tokens**

`styles.css`, `tokens/` e `fonts/` sem edição. `VERSION.md` próprio e curto: origem, commit `9f1a1c65`, data, e "não editar aqui; atualizar copiando de novo". Conferir com `diff -r` contra o HelpHS: só `VERSION.md` difere.

- [ ] **Step 4: Tailwind e CSS**

- `tailwind.config.js` (continua `module.exports`): `colors`, `fontFamily` e `borderRadius` do HelpHS, com `tk` e `rampa`. Sem `typography` e sem `logo-pulse`. Ficam `darkGray`, `mediumGray`, `lightGray`, `accentGray` e a `safelist`, com o comentário "saem na etapa 8". Os `blink*` ficam até a Tarefa 4.
- `index.css`: `@import "../design-system/styles.css";` na primeira linha, antes do `@tailwind`. Ficam a altura 100% de `html/body/#root` e a regra do ícone de calendário no escuro. Saem: fundo e cor de `body`/`#root`, o `overflow: hidden` deles, as barras de rolagem, `--chart-*`, `--bg-*`, `--text-primary`, `--border-color` e `--toast-*` (os avisos passam a ler os do design system, de mesmo nome).
- `index.html`: tirar `class="bg-gray-100"` do `body`.

- [ ] **Step 5: Tema**

`ThemeProvider` deixa de desenhar a `<div>` com cores e devolve só os filhos; tirar `setDarkModeOnLogin` do context, do `Login` e do `AuthCallback`. Em `App.tsx`, nada muda ainda.

- [ ] **Step 6: Verificação padrão**, com os 12 testes antigos passando. No simulado, abrir Dashboard e Patrimônios nos dois temas: iguais a antes, salvo a fonte.

- [ ] **Step 7: Commit** — `feat: tokens do design system da HS e tema que respeita a escolha da pessoa`

### Task 3: Kit de componentes e trava

**Files:**
- Create: `src/lib/utils.ts`, `src/components/ui/{Alert,Avatar,Badge,Button,Card,Checkbox,FileUpload,Icon,Input,KpiCard,Modal,Pagination,RadioCards,Selector,SelectMenu,Spinner,Switch,Table,Tabs,Textarea,Tooltip}.tsx`, `src/components/ui/index.ts`, `src/components/ui/Avisos.tsx`, `src/components/ui/kit.test.tsx`, `src/test/padroes.test.ts`
- Modify: `src/App.tsx` (os dois `<Toaster>` viram um `<Avisos />`)

**Interfaces:**
- Consumes: classes da Tarefa 2, `montar`.
- Produces: tudo por `import { ... } from '../components/ui'`, com as props do HelpHS. As mais usadas: `Button { variant?: 'primary'|'secondary'|'danger'|'success'|'ghost'; size?: 'sm'|'md'|'lg'; loading?; icon?; fullWidth?; to? }`, `Input { label?; error?; hint? } & InputHTMLAttributes`, `Modal { open; onClose; title?; size?: 'sm'|'md'|'lg'|'xl' }` + `ModalFooter`, `Alert { variant?: 'info'|'success'|'warning'|'danger'; onDismiss? }`, `Badge { variant? }`, `Switch { checked; onChange(checked) ; label?; size? }`, `Avatar { name; size? }`, `Spinner { size? }`. `Avisos` não recebe props. Em `padroes.test.ts`, a lista `MIGRADOS: string[]`, que cada etapa aumenta.

- [ ] **Step 1: Escrever os testes que falham**

`kit.test.tsx`:

```tsx
it('Modal fecha no Escape e no X, não no fundo, e devolve o foco', async () => { /* onClose 1x por Escape, 1x pelo botão, 0x no clique do fundo; document.activeElement volta ao botão que abriu */ });
it('Button em loading não dispara clique', async () => { /* onClick não chamado; button.disabled === true */ });
it('Input liga rótulo e erro ao campo', async () => { /* label[for] === input.id; aria-invalid="true"; aria-describedby aponta para o texto do erro */ });
it('Pagination diz a faixa em frase', async () => {
  const { caixa } = await montar(<Pagination page={2} pageSize={10} total={84} onPageChange={() => {}} itemLabel="patrimônios" />);
  expect(caixa.textContent).toMatch(/11.*20.*84.*patrimônios/);
});
```

`padroes.test.ts` tira comentários de cada arquivo de `MIGRADOS` e reprova:

```ts
const PROIBIDOS: [string, RegExp][] = [
  ['hexadecimal', /#[0-9a-fA-F]{6}\b|\[#[0-9a-fA-F]{3,8}\]/],
  ['dark:', /\bdark:/],
  ['cor crua', /\b(?:bg|text|border|ring|from|to|via|fill|stroke|divide|placeholder)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|pink|rose)-\d/],
  ['cor antiga', /\b(?:darkGray|mediumGray|lightGray|accentGray)\b/],
  ['texto menor que 12px', /text-\[(?:[0-9]|1[01])px\]/],
  ['animação em laço', /animate-(?:ping|pulse|bounce|blink)/],
  ['caixa do navegador', /(?:^|[^.\w])(?:alert|confirm|prompt)\(|window\.(?:alert|confirm|prompt)\(/],
  ['recurso externo', /src\s*=\s*[{"'`][^>]{0,200}https?:\/\/|icons8/],
];
```

Um caso prova que a trava pega: cada padrão reprova um texto de exemplo. Outro prova que todo caminho de `MIGRADOS` existe. O kit copiado fica fora da lista (tem um `dark:` no `Selector` e textos de 9 e 11px que são do pacote); `Avisos.tsx` entra.

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/components/ui src/test`. Esperado: FAIL, módulos inexistentes.

- [ ] **Step 3: Copiar e adaptar o kit**

Só três adaptações: `Badge.tsx` fica apenas com `Badge` (saem `StatusBadge`, `PriorityBadge`, `SemPrioridade`, `TagBadge` e os imports de `lib/status` e `lib/prioridade`); `index.ts` sem os itens que não vieram; comentários que falam de tela ou decisão do HelpHS saem. Se `tsc` reclamar de biblioteca, subir `lib` do `tsconfig.json` para `["ES2020", "DOM", "DOM.Iterable"]`, sem mexer no resto.

- [ ] **Step 4: `Avisos`** — `react-hot-toast`, `top-right`, 4000 ms, fundo `var(--toast-bg)`, texto `var(--toast-color)`, borda `1px solid var(--toast-border)`, ícones com `var(--fill-success)` e `var(--fill-danger)`.

- [ ] **Step 5: Verificação padrão.**

- [ ] **Step 6: Commit** — `feat: kit de componentes do design system e trava dos padrões visuais`

### Task 4: Casca, rotas e telas de apoio

**Files:**
- Create: `src/lib/navegacao.ts`, `src/components/layout/{AppLayout,Sidebar,Topbar,TelaAntiga}.tsx`, `src/components/layout/casca.test.tsx`, `src/router.test.tsx`
- Modify: `src/App.tsx`, `src/router.tsx`, `src/components/{ProtectedRoute,CentralButton,ErrorBoundary}.tsx`, `src/pages/{Bloqueio,NotFound}.tsx`, `vite.config.ts`, `vite-env.d.ts`, `tailwind.config.js`, `src/test/padroes.test.ts`
- Delete: `src/components/Header.tsx`, `src/components/Sidebar.tsx`

**Interfaces:**
- Consumes: kit; `useAuth(): { user: { id; username; role } | null; loading; logout }`; `useTheme()`.
- Produces: `gruposDoMenu(role: string | undefined): { rotulo: string; itens: { rotulo: string; para: string; icone: LucideIcon }[] }[]`; `<TelaAntiga>{children}</TelaAntiga>`; `Sidebar { recolhida: boolean; gavetaAberta: boolean; aoFecharGaveta: () => void }`; `Topbar { menuRecolhido: boolean; gavetaAberta: boolean; aoAbrirGaveta: () => void; aoAlternarMenu: () => void }`; constante global `__VERSAO_APP__: string`.

- [ ] **Step 1: Escrever os testes que falham**

`casca.test.tsx`:

```tsx
it('grupos e itens do menu', () => {
  const nomes = gruposDoMenu('Administrador').map((g) => [g.rotulo, g.itens.map((i) => i.rotulo)]);
  expect(nomes).toEqual([
    ['Principal', ['Dashboard', 'Patrimônios']],
    ['Movimentação', ['Transferências', 'Baixas', 'Inventário']],
    ['Administração', ['Cadastros', 'Log de Auditoria']],
  ]);
});
it.each(['Gerente', 'Gestor', 'Usuário', undefined])('%s não vê o Log', (perfil) => {
  expect(JSON.stringify(gruposDoMenu(perfil))).not.toContain('/logs');
});
it('medidas', async () => { /* aside contém md:w-64; recolhida contém md:w-[72px]; header contém h-16 */ });
it('gaveta fechada sai da ordem do teclado', async () => { /* aside contém invisible e md:visible; aberta não contém invisible */ });
it('Escape fecha a gaveta', async () => { /* aoFecharGaveta 1x */ });
it('recolhido, cada link mantém nome acessível', async () => { /* textContent de cada <a> não vazio */ });
it('menu do usuário: tema, sair, Escape devolve o foco', async () => { /* Switch "Modo escuro" chama toggleDarkMode; "Sair" chama logout e vai a /login */ });
it('nome comprido corta', async () => { /* username de 80 caracteres: o <p> do nome tem truncate e o contêiner min-w-0 */ });
```

`router.test.tsx`, com as páginas trocadas por `vi.mock` e `MemoryRouter`:

```tsx
it('sem sessão, /patrimonios vai para o login sem desenhar o menu', async () => { /* contém "tela de login"; querySelector('aside') === null */ });
it('Gestor em /logs vê Acesso negado dentro da casca', async () => { /* aside existe; "Acesso negado"; o mock de Logs não montou */ });
it('Administrador em /logs vê a página', async () => { /* o mock de Logs montou, dentro de aside + main */ });
it('endereço inexistente mostra 404 sem casca', async () => { /* "Página não encontrada"; querySelector('aside') === null */ });
it('cada rota antiga está dentro da moldura', async () => { /* [data-tela-antiga] existe em dashboard, patrimonios, transferencias, baixas, inventarios, inventarios/1/conferencia, cadastros e logs */ });
```

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/components/layout src/router.test.tsx`.

- [ ] **Step 3: Menu, topo e layout**

Estrutura e classes de `HelpHS/frontend/src/components/layout/{Sidebar,Topbar,AppLayout}.tsx`, com estas diferenças:
- Ícones `lucide-react`: `LayoutDashboard`, `Package`, `ArrowLeftRight`, `PackageX`, `ClipboardCheck`, `FolderCog`, `ScrollText`.
- Cabeçalho do menu: `HS2.ico` (24px) + "ControlHS"; recolhido, só o ícone. Rodapé: `ControlHS {__VERSAO_APP__}` e "© {ano} Health & Safety Tech". Sem links de política, sem novidades.
- Textos de 10 e 11px do original viram `text-xs`. Links do menu com `no-underline hover:no-underline`, porque `base.css` sublinha link ao passar o mouse.
- A gaveta fechada ganha `invisible md:visible`; o botão do celular usa `aria-expanded={gavetaAberta}`.
- Topo sem sino e sem "Meu perfil". O menu do usuário mostra `username` e perfil.
- `Dashboard` leva a `/dashboard`; o item Inventário fica ativo também em `/inventarios/:id/conferencia`.
- `__VERSAO_APP__` vem de `define` no `vite.config.ts`, lendo `package.json`, em todos os modos; declarar em `vite-env.d.ts`.

- [ ] **Step 4: `TelaAntiga` e rotas**

`TelaAntiga` é `<div data-tela-antiga className="absolute inset-0 overflow-auto bg-gray-100 dark:bg-darkGray text-base text-gray-900 dark:text-lightGray">`. Funciona porque `<main>` é `relative`: cobre o espaçamento dele, dá altura real às páginas que usam `h-full` e mantém os 16px herdados que elas esperam. Não pôr `z-index`: criaria um contexto de empilhamento e as janelas antigas ficariam atrás do menu.

`router.tsx`: `/login`, `/auth/callback` e `*` fora da casca; as demais dentro de uma rota de layout `<ProtectedRoute><AppLayout /></ProtectedRoute>`, com `<Outlet />` dentro de um `Suspense` próprio para o menu não piscar ao trocar de página. `/logs`: `RequireAdmin` por fora de `TelaAntiga`, devolvendo `<Bloqueio />` quando não é Administrador. `App.tsx` fica só com `<AppRoutes />` e `<Avisos />`; o `CentralButton` passa para o `AppLayout`.

- [ ] **Step 5: Telas de apoio e botão da Central**

- `NotFound`: "Página não encontrada", "O endereço que você acessou não existe ou foi removido.", botão "Ir para o início" → `/dashboard`.
- `Bloqueio`: "Acesso negado", "Você não tem permissão para acessar esta página.", botão "Ir para o início". Sai o piscar, e o título da aba deixa de dizer "DataCoreHS": passa a "Acesso negado | ControlHS". Tirar `blink*` do Tailwind.
- `ErrorBoundary`: mesmos textos e botões ("Voltar ao Dashboard", "Recarregar página"), com "Algo deu errado" no título. Ele fica fora do Router, então usa `Button` sem `to`.
- Carregando (`PageLoader`, `ProtectedRoute`, `RequireAdmin`): `Spinner` com texto "Carregando…".
- `CentralButton`: vira link `<a target="_blank" rel="noopener noreferrer" aria-label="Abrir a Central HS (nova aba)">`, 48px, `bg-surface border-borda`, `z-30` (abaixo das janelas e da gaveta), sem `animate-ping`, sem girar nem crescer; dica com o `Tooltip` do kit.

- [ ] **Step 6: Apagar `Header.tsx` e a `Sidebar.tsx` antiga** e pôr em `MIGRADOS` tudo desta tarefa, menos `TelaAntiga.tsx`.

- [ ] **Step 7: Verificação padrão** e commit — `feat: casca nova com menu único, topo e telas de apoio`

### Task 5: Login e volta da Microsoft

**Files:**
- Create: `src/components/layout/MolduraDeEntrada.tsx`, `src/components/LogoMicrosoft.tsx`, `src/pages/Login.test.tsx`
- Modify: `src/pages/Login.tsx`, `src/pages/AuthCallback.tsx`, `src/pages/AuthCallback.test.tsx`, `src/test/padroes.test.ts`

**Interfaces:**
- Consumes: `Input`, `Button`, `Alert`, `Spinner`; `irParaLoginMicrosoft()`, `mensagemDeErroSso(codigo)`, `ssoAtivo()`, que não mudam.
- Produces: `MolduraDeEntrada { titulo: string; subtitulo?: string; children: ReactNode }`.

- [ ] **Step 1: Escrever os testes que falham**

```tsx
it('entra e vai para o dashboard sem mexer no tema', async () => { /* theme "light" salvo → continua "light" e <html> sem dark */ });
it('mostra o erro de senha', async () => { /* 401 → role="alert" com "Usuário ou senha incorretos." */ });
it('erro_sso aparece e sai do endereço', async () => { /* mensagem de mensagemDeErroSso; location.search vazio */ });
it('botão da Microsoft só com SSO ativo', async () => { /* ssoAtivo false → ausente; true → "Entrar com Microsoft" */ });
it('mostrar e ocultar senha', async () => { /* type alterna; aria-label "Mostrar senha" / "Ocultar senha" */ });
```

Em `AuthCallback.test.tsx`, no caso do ticket válido: com `theme` "light", continua "light"; com "dark", continua "dark".

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/pages`. Os de tema já passam pela Tarefa 2; os demais falham.

- [ ] **Step 3: Implementar**

`MolduraDeEntrada` segue o `LoginPage` do HelpHS: apresentação à esquerda (`lg:w-3/5`), formulário à direita, só o formulário abaixo de `lg`. Os dois painéis carregam a classe `dark` (fundo escuro fixo, como nos outros sistemas), com `bg-surface-base` e `bg-surface` no lugar dos hexadecimais. Sem o brilho pulsante do logo e do selo. Logo: `assets/logo.png`. Textos da esquerda:
- Título: "O patrimônio da Health & Safety num lugar só". Texto: "Cadastro, transferências, baixas e inventário dos bens da empresa."
- Três itens: "Bens sempre localizados — quem está com cada bem e em que setor"; "Movimentações com aprovação — transferências e baixas registradas do pedido à conclusão"; "Inventário conferido — cada item com situação, data e responsável".

Formulário: "Bem-vindo de volta" / "Entre com suas credenciais para continuar"; campos "Usuário" e "Senha" com rótulo visível e os `autoComplete` de hoje; "Entrar"; separador "ou"; "Entrar com Microsoft" (`Button` secundário + `LogoMicrosoft`); "Problemas para acessar? Contate o administrador." `LogoMicrosoft` é a única exceção de cor: fica fora de `MIGRADOS`, com o motivo em comentário.

`AuthCallback`: só a parte visual muda. O efeito, o `useRef` e a troca única do ticket ficam idênticos.

- [ ] **Step 4: Verificação padrão** e commit — `feat: login e volta da Microsoft no design system`

### Task 6: Conferência no navegador e documentação

**Files:**
- Modify: `CLAUDE.md` (raiz), `frontend/README.md`

- [ ] **Step 1: Conferir com `npm run dev:simulado` e Playwright**, em 1366x768 e 390x844, claro e escuro:
  - Login (certo, senha errada, botão da Microsoft visível, sem clicar nele), sair, 404, `/logs` como `gestor`.
  - Menu aberto, recolhido e gaveta; `Tab` percorre na ordem, com foco visível; "Pular para o conteúdo principal" funciona.
  - As oito telas antigas abrem, rolam e mostram suas janelas **por cima** do menu, do topo e do botão da Central.
  - Nenhuma rolagem lateral da página a 390px causada pela casca. Rolagem que já existia numa tela antiga é anotada, não corrigida.
  - Console sem erro novo. Na aba de rede, nenhuma chamada a `authapicontrolhs` nem a `icons8`.

- [ ] **Step 2: Corrigir o que aparecer**, com teste quando der para testar em jsdom.

- [ ] **Step 3: Documentar** — No `CLAUDE.md`: `npm run dev:simulado` como o jeito de testar o front; `src/design-system/` é cópia do HelpHS e não se edita; tela não migrada fica em `TelaAntiga`; ao migrar, sai dela e entra em `MIGRADOS`. No `frontend/README.md`, o mesmo em uma seção curta.

- [ ] **Step 4: Verificação padrão, commit e push** — `docs: base do redesign e API simulada no CLAUDE.md`

- [ ] **Step 5: Publicar só com o OK do Erick** — serviço `erick_controlhs-sistema` no Easypanel. Antes, anotar o commit publicado hoje, para poder voltar. Depois, conferir em produção só com leitura: login por senha e pela Microsoft (feito pelo Erick), menu e abertura das telas.
