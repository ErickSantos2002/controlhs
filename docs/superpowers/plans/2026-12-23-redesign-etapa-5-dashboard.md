# Redesign, etapa 5: Dashboard — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refazer o Dashboard no design system, com a faixa de pendências por perfil e sem a tabela que repete Patrimônios.

**Architecture:** O Dashboard deixa de ter contexto e carga próprios: lê `usePatrimonios`, `useTransferencias` e `useBaixas`, os mesmos dados das listas. As contas ficam em `lib/`, sem React. Os filtros são os de Patrimônios (`FiltrosDeBens`), no endereço, com os campos num componente que as duas telas usam.

**Tech Stack:** React 19, TypeScript, Tailwind 3.4, react-router-dom 6, vitest + jsdom. Nenhuma dependência nova; saem `recharts`, `file-saver` e `@types/file-saver`.

**Spec:** `docs/superpowers/specs/2026-12-23-redesign-design-system-design.md` (seções 5.3, 5.6, 7 e 9).

## Global Constraints

- Nenhuma mudança em `backend/`, banco ou contrato da API.
- Código, comentários, interface e commits em português do Brasil. Sem emoji na interface.
- Em arquivo migrado: nenhum hexadecimal, `dark:`, cor crua do Tailwind, `white` ou `black`; texto de no mínimo 12px; nenhum `window.confirm`, `window.prompt` ou `alert`.
- `src/design-system/**` e `src/components/ui/**` não se editam.
- A 390px a página não rola de lado.
- **Nunca abrir `npm run dev`** (API de produção). Usar `npm run dev:simulado`.
- Repositório público: dados de teste inventados. `git add` por caminho, nunca `-A`.
- Commit na `main`, terminando com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Push no fim, depois da revisão. Publicação do front já autorizada pelo Erick durante o recesso.
- Comandos rodam de dentro de `frontend/`. "Verificação padrão" = `npx tsc -b --noEmit`, `npx vitest run` e `npm run build`, em paralelo, sem erro (hoje são 448 testes).

## O que a tela faz hoje (conferir item a item no fim)

| Hoje | Na tela nova |
|---|---|
| "Bem-vindo, nome (perfil)" | "Olá, nome." O perfil já aparece no topo da casca |
| Atualizar Dados | Mantém, secundário; atualiza bens, transferências e baixas |
| Filtros: categoria, setor, situação | À vista. "Situação" passa a "Status", como em Patrimônios |
| Filtros: responsável, período de aquisição, personalizados | Em "Mais filtros" |
| Busca que recorta números e gráficos | Mantém, no topo; ganha busca por ID |
| Começa sem filtro para todos os perfis | Mantém |
| Total de itens, valor total, depreciação acumulada | Mantém; valor grande abreviado, com o exato embaixo |
| Bens ativos, com manutenção e baixados embaixo | Mantém |
| Valor por categoria e quantidade por setor (pizza) | Mantém o conteúdo, em barras |
| Depreciação por categoria e top 10 responsáveis (barras) | Mantém |
| Tabela "Bens Patrimoniais", paginação e Excel | Sai; tudo está em Patrimônios |
| Carregando, erro com "Tentar novamente", vazio com "Limpar filtros" | Mantém |
| — | **Novo:** Pendências |

**Defeitos de hoje que esta etapa corrige:**

1. O Dashboard busca os bens por conta própria e guarda: depois de editar um bem ou aprovar uma baixa, ele mostra o número antigo até alguém clicar em Atualizar.
2. Sair e entrar com outra pessoa na mesma aba herda dados e filtros.
3. São cinco cores para mais setores que isso: fatias diferentes saem com a mesma cor.
4. Bem sem categoria, setor ou responsável some dos gráficos, e a soma não bate com o total.

## Decisões deste plano

- **Os quatro gráficos viram barras horizontais com o valor escrito ao lado.** A spec mantém os quatro com a paleta dos tokens; a paleta tem 7 cores, medidas para não se confundirem, e há mais setores que isso. Em barra o nome fica escrito ao lado, uma cor só (`chart-1`) basta, nada depende de passar o mouse e funciona no celular e no leitor de tela.
- **As barras são HTML simples, sem `recharts`.** O pacote só é usado nesta tela e sai do projeto. O mesmo vale para `file-saver`, que só servia ao Excel daqui.
- **Bens baixados continuam contando** no total e nos valores, como hoje.
- **Pendências sem nenhum item somem;** se não sobrar linha: "Nenhuma pendência."
- **O link da pendência leva status, setor e responsável sempre escritos,** e a quantidade sai do mesmo filtro da lista. Assim os dois números não têm como divergir.

## Review Focus

1. Gestor sem setor cadastrado: não vê transferência para aprovar (a API recusaria) e nada quebra.
2. Transferências ou baixas fora do ar com os bens carregados: os números e gráficos aparecem, e Pendências diz que não carregou, em vez de "Nenhuma pendência."
3. Depreciação negativa (bem que vale mais do que custou): o cartão mostra o valor negativo; no gráfico a categoria não aparece, como hoje, e nenhuma barra sai com largura inválida.
4. Categoria, setor ou pessoa com nome muito longo a 390px: quebra a linha e não alarga a página.
5. Aprovar pela lista e voltar ao Dashboard: a pendência e os números já vêm novos, sem clicar em Atualizar.

---

### Task 1: Regras do painel e das pendências

**Files:**
- Create: `src/lib/painel.ts`, `src/lib/pendencias.ts`
- Test: `src/lib/painel.test.ts`, `src/lib/pendencias.test.ts`

**Interfaces:**
- Consumes: `FiltrosDeBens`, `Pessoa`, `depreciacaoDe`, `emReais`, `totalizar` (`lib/patrimonios`); `filtrosPadraoT`, `VALIDOS_T`, `recortarTransferencias` (`lib/transferencias`); `FILTROS_PADRAO_B`, `recortarBaixas` (`lib/baixas`); `Nomes` (`lib/filtros`)
- Produces:
  - `FILTROS_DO_PAINEL: FiltrosDeBens` (tudo em `'todos'`, `''` e `'nenhum'`)
  - `interface Barra { chave: string; nome: string; valor: number }`
  - `agrupar(bens: Patrimonio[], campo: 'categoria_id' | 'setor_id' | 'responsavel_id', medir: (b: Patrimonio) => number, nomes: Map<number, string>, limite?: number): Barra[]`
  - `contarPorStatus(bens: Patrimonio[]): { ativo: number; manutencao: number; baixado: number }`
  - `reaisCurto(valor: number): string`
  - `interface Pendencia { chave: 'aprovar' | 'efetivar' | 'suas' | 'baixas'; quantidade: number; texto: string; para: string }`
  - `pendenciasDe(transferencias: Transferencia[], baixas: Baixa[], pessoa: Pessoa, nomes: Nomes): Pendencia[]`

- [ ] **Step 1: Escrever os testes que falham.** `painel.test.ts`:
  - `agrupar` soma por campo, ordena do maior para o menor, com empate por nome, e corta no `limite`;
  - bem sem o campo entra como `nome: 'Sem cadastro'`; ID que não está em `nomes` sai como `#9`;
  - grupo com soma zero ou negativa não aparece;
  - `reaisCurto(1234567.89)` → `R$ 1,2 mi`, `reaisCurto(350000)` → `R$ 350 mil`, `reaisCurto(99999.5)` → `R$ 99.999,50`, `reaisCurto(-2500000)` → `-R$ 2,5 mi` (trocar o espaço fixo por comum ao comparar).

  `pendencias.test.ts`, com transferências pendentes e aprovadas em setores e responsáveis variados e baixas nos três status:
  - Administrador: aprovar (todas as pendentes), efetivar (todas as aprovadas), baixas (pendentes), nesta ordem;
  - Gestor do setor 2: aprovar só as que saem do 2 ou vão para ele; efetivar de qualquer setor, com `setor=todos` no link; sem linha de baixa;
  - Gestor sem setor: sem linha de aprovar;
  - Gerente e usuário comum: só `suas`, com as pendentes em que é responsável de origem ou destino;
  - quantidade zero não gera linha; nada pendente → `[]`;
  - textos: `1 transferência aguardando aprovação`, `3 transferências aguardando aprovação`, `1 transferência aguardando efetivação`, `2 transferências suas aguardando aprovação`, `1 baixa aguardando aprovação`;
  - para os quatro perfis, abrir cada `para` dá a mesma quantidade:

```ts
const endereco = new URLSearchParams(p.para.split('?')[1]);
const filtros = lerDoEndereco(endereco, filtrosPadraoT(pessoa), VALIDOS_T, travadosPara(pessoa.role));
expect(recortarTransferencias(transferencias, filtros, nomes)).toHaveLength(p.quantidade);
```

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/lib/painel.test.ts src/lib/pendencias.test.ts`. Esperado: FAIL, módulos inexistentes.
- [ ] **Step 3: Implementar.** Em `pendenciasDe`, cada linha define status, setor e responsável; a quantidade é o tamanho de `recortarTransferencias` com eles, e `para` escreve os três. `reaisCurto` usa `Intl` com `notation: 'compact'` a partir de 100 mil em módulo; abaixo, `emReais`.
- [ ] **Step 4: Rodar e ver passar**, e a verificação padrão.
- [ ] **Step 5: Commit** — `feat: regras do painel e das pendências por perfil`

### Task 2: Filtros de bens num componente só

**Files:**
- Create: `src/components/patrimonios/FiltrosDosBens.tsx`
- Modify: `src/pages/Patrimonios.tsx`
- Test: `src/pages/Patrimonios.test.tsx` (os que existem continuam valendo; nenhum muda)

**Interfaces:**
- Consumes: `FiltrosDeBens` (`lib/patrimonios`)
- Produces:
  - `FiltrosAVista({ filtros, filtrar })`: categoria, setor e status
  - `MaisFiltros({ filtros, filtrar, travarResponsavel? })`: responsável, "Adquirido de", "Adquirido até" e "Personalizado"
  - `ativosEmMais(diferentes: (keyof FiltrosDeBens)[]): number`

- [ ] **Step 1:** Rodar `npx vitest run src/pages/Patrimonios.test.tsx`. Esperado: PASS (a rede desta refatoração).
- [ ] **Step 2: Mover** os campos de `Patrimonios.tsx` para o componente, que lê os cadastros de `usePatrimonios`. Rótulos, ordem e opções ficam iguais.
- [ ] **Step 3: Rodar e ver passar**, e a verificação padrão.
- [ ] **Step 4: Commit** — `refactor: filtros de bens num componente, para Patrimônios e Dashboard`

### Task 3: A tela

**Files:**
- Create: `src/components/painel/Pendencias.tsx`, `src/components/painel/Barras.tsx`
- Modify: `src/pages/Dashboard.tsx` (reescrita), `src/main.tsx` (sai `DashboardProvider`), `src/router.tsx` (sai de `antiga`), `src/router.test.tsx`, `src/test/padroes.test.ts` (entra em `MIGRADOS`, com os três componentes novos desta etapa), `package.json` e `package-lock.json`
- Delete: `src/context/DashboardContext.tsx`
- Test: `src/pages/Dashboard.test.tsx`

**Interfaces:**
- Consumes: tudo das Tarefas 1 e 2; `useListaNoEndereco`, `BarraDeFiltros`, `EstadoDaLista`, `KpiCard`, `Card`
- Produces: rota `/dashboard` fora de `TelaAntiga`; endereço com os mesmos nomes de campo de Patrimônios

- [ ] **Step 1: Escrever os testes que falham**, com os providers reais e `services/controlapi` simulado, como em `pages/Baixas.test.tsx`:
  - "mostra os quatro números e os quatro gráficos, com o valor de cada barra em texto";
  - "filtrar recorta números e gráficos, vai para o endereço e não muda as pendências";
  - "Limpar volta a tudo, inclusive para o gestor, que aqui não começa no setor dele";
  - "a pendência abre a lista com a mesma quantidade": renderiza `Dashboard` e `Transferencias` nas rotas delas, clica na linha e compara com o "de N" da paginação;
  - "Gerente vê só as dele; sem nada, diz Nenhuma pendência.";
  - "transferências fora do ar: pendências avisa e oferece tentar de novo, e os números continuam";
  - "ao entrar, busca de novo por trás";
  - "aprovar uma baixa na lista e voltar: a pendência some e os bens ativos diminuem, sem Atualizar";
  - "nome longo quebra a linha" (classe `break-words` no nome da barra);
  - "erro nos bens oferece tentar de novo"; "filtro sem resultado diz isso";
  - "não existe tabela nem Exportar".
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/pages/Dashboard.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Ordem da página: `BarraDeFiltros` (título "Olá, nome.", descrição "A situação dos bens da empresa."), quatro `KpiCard`, Pendências, gráficos em duas colunas a partir de `lg`.
  - Cartões: "Total de bens"; "Valor atual" e "Depreciação", com `reaisCurto` e o exato em `sub` quando abreviou; "Bens ativos", com `sub` de manutenção e baixados quando houver.
  - `Pendencias` recebe `{ itens: Pendencia[], carregando, erro, aoTentar }`; cada linha é um `Link` inteiro clicável. A pessoa vem de `useAuth`, com o setor do cadastro em `usuarios` (o mesmo que `podeAprovar` usa).
  - `Barras` recebe `{ titulo, itens: Barra[], formatar: (v: number) => string }`: lista com nome (quebra linha), valor em `tabular-nums` e barra `bg-chart-1` proporcional ao maior, `aria-hidden`. Vazio: "Sem dados para exibir."
  - Títulos: "Valor por categoria", "Bens por setor", "Depreciação por categoria", "Maiores valores por responsável" (`limite` 10).
  - Ao entrar, `atualizar()` de transferências e de baixas (as duas já atualizam os bens, e a carga em andamento é reaproveitada).
- [ ] **Step 4: Remover** `DashboardContext.tsx` e o provider; `npm uninstall recharts file-saver @types/file-saver`, conferindo antes com `grep` que ninguém mais importa.
- [ ] **Step 5: Rodar e ver passar**, e a verificação padrão. Anotar o tamanho do bundle antes e depois.
- [ ] **Step 6: Commit** — `feat: Dashboard no design system, com pendências por perfil`

### Task 4: Conferência, documentação e revisão

**Files:**
- Modify: `CLAUDE.md` (sai `Dashboard` da ordem dos contextos; entra uma linha sobre `lib/pendencias.ts`), `frontend/README.md` (o que citar `recharts`, `file-saver` ou `DashboardContext`)

- [ ] **Step 1:** `npm run dev:simulado` e percorrer em 1366px e 390px, claro e escuro, com os quatro usuários: a tabela "O que a tela faz hoje" item a item; cada pendência contra a lista que abre; aprovar e voltar; nome longo; tudo de novo só com o teclado. Esperado: nenhum erro novo no console e nenhuma rolagem lateral.
- [ ] **Step 2:** Atualizar os documentos e commit `docs: Dashboard sem contexto próprio`.
- [ ] **Step 3:** Revisão independente da etapa inteira, um passe de correção, push, publicar só o front e conferir em produção só com leitura.
