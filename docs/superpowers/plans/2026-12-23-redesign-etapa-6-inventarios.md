# Redesign, etapa 6: Inventários — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refazer a lista de inventários, as janelas de criar, editar, ver e excluir e o relatório em PDF no design system, com um provider só.

**Architecture:** `InventarioContext` passa a guardar só a lista de sessões, com `useCarga`, como Baixas; setores, categorias, pessoas e bens vêm de `usePatrimonios`. Filtro, ordem, contagem e textos ficam em `lib/inventarios.ts`, sem React; o PDF, em `lib/relatorioDeInventario.ts`. A página segue o molde de `pages/Baixas.tsx`.

**Tech Stack:** React 19, TypeScript, Tailwind 3.4, react-router-dom 6, vitest + jsdom, jspdf + jspdf-autotable (já no projeto). Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-23-redesign-design-system-design.md` (seções 5.4, 5.6, 7 e 9).

## Global Constraints

- Nenhuma mudança em `backend/`, banco ou contrato da API.
- Código, comentários, interface e commits em português do Brasil. Sem emoji na interface.
- Em arquivo migrado: nenhum hexadecimal, `dark:`, cor crua do Tailwind, `white` ou `black`; texto de no mínimo 12px; nenhum `window.confirm`, `window.prompt` ou `alert`.
- `src/design-system/**` e `src/components/ui/**` não se editam.
- A 390px a página não rola de lado: conferir `scrollWidth - clientWidth` do `main`, não só do documento.
- **Nunca abrir `npm run dev`** (API de produção). Usar `npm run dev:simulado`.
- Repositório público: dados de teste inventados. `git add` por caminho, nunca `-A`.
- Commit na `main`, terminando com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Push no fim, depois da revisão. Publicação do front já autorizada pelo Erick durante o recesso.
- Comandos rodam de dentro de `frontend/`. "Verificação padrão" = `npx tsc -b --noEmit`, `npx vitest run` e `npm run build`, em paralelo, sem erro (hoje são 484 testes).

## O que a tela faz hoje (conferir item a item no fim)

| Hoje | Na tela nova |
|---|---|
| Atualizar, Nova Sessão (Administrador e Gerente) | Mantém; o botão passa a "Novo inventário" |
| Números: total, em andamento, concluídos, cancelados, seguindo o filtro | Mantém, em faixa baixa |
| Busca por título ou descrição | Mantém, sem ligar para acento |
| Filtros: status, tipo | À vista |
| Filtros: responsável, data de início (só "a partir de") | Em "Mais filtros"; ganha o "até", que existe no código e não aparece na tela |
| Colunas: ID, título com descrição, tipo, status, responsável, data de início | Mantém; ordena por início, mais novo primeiro |
| Paginação de 10 | Mantém |
| Conferir (em andamento, Administrador e Gerente) | Mantém, na linha e no detalhe |
| Exportar PDF (concluído, todos os perfis) | Mantém, na linha e no detalhe |
| Visualizar | Clique na linha ou no título |
| Editar (Administrador e Gerente, em qualquer status) | Só em andamento: a API recusa os outros |
| Editar: título, descrição, responsável, status | Mantém, menos o status |
| Excluir com confirmação (Administrador) | Mantém |
| Criar: título, descrição, tipo, setor ou categoria, responsável | Mantém |
| Detalhe: status, descrição, tipo, setor ou categoria, responsável, início e fim, números, itens | Mantém; ganha os pendentes e o ID do bem |

**Defeitos de hoje que esta etapa corrige:**

1. Encerrar pelo campo "Status" da edição não registra a data de fim nem pede confirmação, e não tem volta. Finalizar e cancelar pela conferência fazem o certo.
2. Editar aparece em inventário encerrado, e a API sempre recusa.
3. Falha ao excluir ou salvar troca a página inteira por uma tela de erro.
4. O detalhe e o PDF escrevem `pendente` cru, e o detalhe não mostra quantos faltam.
5. O filtro de data compara com meia-noite de Londres: perto da virada do dia, uma sessão cai no dia errado.
6. Título com menos de 3 letras passa pela tela e a API recusa com um erro que não diz o motivo.
7. A página monta um segundo provider com cache de 5 minutos: finalizar na conferência e voltar pode mostrar "em andamento".
8. Descrição ou título longo sai cortado na borda do PDF.

## Decisões deste plano

- **O status sai da edição.** Para encerrar: Conferir, e lá Finalizar ou Cancelar, que confirmam e gravam a data.
- **Na criação, a janela diz quantos bens entram** ("12 bens entram neste inventário."). A API tira a fotografia na hora e bem cadastrado depois não entra. Com zero, avisa que o inventário nasce vazio, sem impedir. Como hoje a API inclui bem já baixado, a frase diz quantos são: "418 bens entram neste inventário, 37 já baixados."
- **O responsável já vem como quem está criando.** Hoje mostra "Nenhum", mas a API grava quem criou.
- **Os números do detalhe e do PDF são contados dos itens** (`contarItens`, da conferência): uma chamada em vez de duas, sem como divergirem.
- **Conferir e voltar devolve a lista filtrada,** como já acontece na página do bem.
- **`jspdf` carrega só no clique em PDF.**
- **O log não é gravado pelo front:** a API já registra tudo de inventário.

## Review Focus

1. Setor ou categoria apagado depois (a API deixa nulo): o detalhe e o PDF dizem que foi excluído, sem quebrar.
2. Inventário sem nenhum item: detalhe e PDF abrem e dizem isso.
3. Outra pessoa encerrou ou excluiu a sessão com a janela aberta: a recusa da API aparece na janela, e a lista é buscada de novo.
4. Título de 200 letras sem espaço, a 390px e no PDF: quebra, não alarga nem corta.
5. Duplo clique em Criar não cria dois inventários.

---

### Task 1: Regras da lista

**Files:**
- Create: `src/lib/inventarios.ts`
- Test: `src/lib/inventarios.test.ts`

**Interfaces:**
- Consumes: `ehId`, `ehData`, `normalizar`, `diaLocal`, `Ordem`, `Validos` (`lib/filtros`); `Inventario` (`types`); `Patrimonio`
- Produces:
  - `interface FiltrosDeInventario { busca; status; tipo; responsavel; de; ate }` (todos `string`), `FILTROS_PADRAO_I`, `VALIDOS_I`
  - `TIPOS_DE_INVENTARIO: Record<TipoInventario, string>` = `Geral`, `Por setor`, `Por categoria`
  - `recortarInventarios(lista: Inventario[], filtros: FiltrosDeInventario): Inventario[]`
  - `CAMPOS_I = ['inicio']`, `type CampoI`, `ordenarInventarios(lista, ordem: Ordem<CampoI>): Inventario[]` (empate pelo maior ID)
  - `contarInventarios(lista): { total; emAndamento; concluidos; cancelados }`
  - `escopoDe(inv, nomes: { setor(id?): string; categoria(id?): string }): string` → `Geral`, `Por setor: Oficina`, `Por setor (setor excluído)`, `Por categoria (categoria excluída)`
  - `bensDoEscopo(bens: Patrimonio[], tipo: TipoInventario, alvo?: number): { total: number; baixados: number }`

- [ ] **Step 1: Escrever os testes que falham:** busca por título e descrição sem acento; status, tipo e responsável; `de` e `ate` inclusivos pelo dia local (sessão de `2026-03-11T01:00:00Z` é do dia 10 no Brasil: montar a data com `new Date(ano, mes, dia, 23, 30)` para valer em qualquer fuso); filtro inválido no endereço cai no padrão; ordem nos dois sentidos com empate; contagem; `escopoDe` nos cinco casos; `bensDoEscopo` geral, por setor, por categoria e sem alvo escolhido (zero).
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/lib/inventarios.test.ts`. Esperado: FAIL, módulo inexistente.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar e ver passar**, e a verificação padrão.
- [ ] **Step 5: Commit** — `feat: regras da lista de inventários`

### Task 2: Contexto enxuto e API simulada

**Files:**
- Modify: `src/context/InventarioContext.tsx` (reescrita), `src/types/inventarios.types.ts` (saem `InventariosKPIs`, `FiltrosInventario`, `FiltrosItensInventario`), `simulado/servidor.ts`
- Test: `src/context/InventarioContext.test.tsx`, `simulado/servidor.test.ts`

**Interfaces:**
- Consumes: `useCarga`
- Produces: `useInventario(): { inventarios; loading; atualizando; error; createInventario(data): Promise<Inventario>; updateInventario(id, data): Promise<void>; deleteInventario(id): Promise<void>; refreshData(): Promise<void>; atualizar(): Promise<void> }`. Falha de gravação sobe para quem chamou e não toca em `error`.

A página antiga usa campos que saem daqui; por isso esta tarefa e a 4 vão num commit só, no fim da 4. Até lá, valem os testes desta tarefa.

- [ ] **Step 1: Escrever os testes que falham.** Contexto: carrega com token e não sem ele; trocar o token esvazia e busca; criar põe na lista; editar troca; excluir tira; recusa ao excluir rejeita a promessa, com `error` nulo e a lista inteira. Simulado: criar gera um item `pendente` por bem do setor; título com 2 letras → 422; `por_setor` sem setor → 400; editar encerrado → 400; Gerente excluir → 403; excluir leva os itens; título que começa com `falha` → 500.
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/context/InventarioContext.test.tsx simulado/servidor.test.ts`.
- [ ] **Step 3: Implementar.** No simulado, uma função `gravarInventario` ao lado de `gravarConferencia`, com as recusas de `backend/app/api/inventarios.py`.
- [ ] **Step 4: Rodar e ver passar.**

### Task 3: Relatório em PDF

**Files:**
- Create: `src/lib/relatorioDeInventario.ts`
- Test: `src/lib/relatorioDeInventario.test.ts`

**Interfaces:**
- Consumes: `contarItens`, `mostrarIdDoBem` (`lib/conferencia`); `dataEHora` (`lib/datas`); `STATUS` (`SeloDeStatus`); `escopoDe`
- Produces:
  - `dadosDoRelatorio(inv: InventarioComItens, nomes): { informacoes: [string, string][]; numeros: [string, string][]; itens: string[][]; arquivo: string }`
  - `baixarRelatorio(inv: InventarioComItens, nomes): Promise<void>` (importa `jspdf` e `jspdf-autotable` na hora)

- [ ] **Step 1: Escrever os testes que falham** para `dadosDoRelatorio`: informações na ordem de hoje (título, descrição se houver, tipo com o alvo, status, responsável, início, fim se houver); os seis números; itens pelo ID do bem, com ID, nome, série, situação em português (`Pendente` inclusive) e observação; bem sem dados sai `—`; `arquivo` = `inventario_3_Oficina_2026.pdf`, sem barra nem dois-pontos vindos do título. E um teste de `baixarRelatorio` com o `jspdf` de verdade e 120 itens: salva um arquivo com mais de uma página e o rodapé "Página 1 de N".
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar.** Mesmo relatório de hoje; as informações viram uma tabela sem borda, que quebra o texto longo sozinha.
- [ ] **Step 4: Rodar e ver passar.**
- [ ] **Step 5: Commit** — `feat: relatório de inventário separado da tela, com situações em português`

### Task 4: A tela e as janelas

**Files:**
- Modify: `src/pages/Inventarios.tsx`, `src/components/InventarioModal.tsx`, `src/components/InventarioDetalhes.tsx` (reescritas), `src/pages/InventarioConferencia.tsx` (voltar para a lista filtrada), `src/router.tsx` (sai de `antiga`), `src/router.test.tsx`, `src/test/padroes.test.ts`, `src/services/controlapi.ts` (sai `getEstatisticasInventario`, se ninguém mais usar)
- Test: `src/pages/Inventarios.test.tsx`, `src/pages/InventarioConferencia.test.tsx`

**Interfaces:**
- Consumes: Tarefas 1, 2 e 3; `BarraDeFiltros`, `EstadoDaLista`, `Numeros`, `AcaoDaLinha`, `Ficha`, `ConfirmDialog`, `SeletorDaLista`, `useListaNoEndereco`, `useNomes`
- Produces: `InventarioModal({ pedido: 'criar' | Inventario | null, aoFechar })`, `InventarioDetalhes({ inventario: Inventario | null, aoFechar, aoConferir?, aoBaixar? })`; `state: { lista: string }` ao abrir a conferência

- [ ] **Step 1: Escrever os testes que falham**, com os providers reais e `services/controlapi` simulado, como em `pages/Baixas.test.tsx`:
  - "mostra as colunas, os números e as linhas, de 10 em 10";
  - "filtros no endereço, e Limpar volta a tudo"; "os números seguem o filtro";
  - ações por perfil e status: Administrador (conferir, editar, excluir em andamento; PDF e excluir em concluído), Gerente (sem excluir), Gestor e Usuário (só PDF em concluído);
  - "criar por setor manda só o setor, com quem cria de responsável, e a sessão aparece na lista";
  - "diz quantos bens entram, e avisa quando nenhum"; "título com 2 letras não envia"; "duplo clique cria um só"; "recusa da API aparece na janela, com o que foi digitado";
  - "editar não mostra status nem tipo"; "editar uma sessão que acabou de ser encerrada mostra a recusa e busca a lista de novo";
  - "excluir pede confirmação e diz que os itens vão junto; a recusa fica na janela e a lista continua";
  - "detalhe mostra números, pendentes e itens; erro oferece tentar de novo; sem itens diz isso; setor excluído não quebra";
  - "PDF que falha avisa sem fechar nada";
  - "conferir, finalizar e voltar: a lista já mostra concluído, com o mesmo filtro";
  - "Atualizar busca de novo"; "erro na primeira carga oferece tentar de novo".
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar.** Página no molde de `Baixas.tsx`, uma janela por vez. O título é o botão que abre o detalhe. Detalhe: selo, `Ficha`, números com `Numeros`, itens em tabela pela ordem do ID, dentro da própria rolagem; rodapé com Conferir (em andamento, quem pode) ou Baixar PDF (concluído). Para o PDF da linha, a página busca `getInventario(id)` e chama `baixarRelatorio`. A exclusão usa `ConfirmDialog` dentro da página.
- [ ] **Step 4: Rodar e ver passar**, e a verificação padrão.
- [ ] **Step 5: Commit** (com a Tarefa 2) — `feat: Inventários no design system, com um provider só`

### Task 5: Conferência, documentação e revisão

**Files:**
- Modify: `CLAUDE.md` (o simulado grava sessões de inventário)

- [ ] **Step 1:** `npm run dev:simulado`, a 1366px e 390px, claro e escuro, com os quatro usuários: a tabela "O que a tela faz hoje" item a item; criar, editar, conferir, finalizar, baixar o PDF e abri-lo, excluir; título de 200 letras sem espaço; `falha`; caminho principal só com o teclado; Esc em cada janela. Esperado: nenhum erro novo no console e `main` sem rolagem lateral.
- [ ] **Step 2:** Documentar e commit `docs: API simulada grava inventários`.
- [ ] **Step 3:** Revisão independente da etapa inteira, um passe de correção, push, publicar só o front e conferir em produção só com leitura.
