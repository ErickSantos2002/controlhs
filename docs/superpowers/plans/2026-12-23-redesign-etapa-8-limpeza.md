# Redesign, etapa 8: limpeza — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tirar o que sobrou do visual antigo, fazer a trava de padrões valer para `src/` inteiro e fechar os itens pequenos adiados na etapa 7.

**Architecture:** Só remoção no front, mais uma mudança pequena na API: a busca do log passa a entender o nome que a tela mostra ("Alteração de e-mail", "Usuário"), porque só o servidor vê todas as páginas.

**Tech Stack:** o de hoje. Nenhuma dependência nova; três saem.

**Spec:** `docs/superpowers/specs/2026-12-23-redesign-design-system-design.md` (seção 9, etapa 8).

## Global Constraints

- `backend/` só muda na Tarefa 1, que **depende do OK do Erick**. Sem mudança de banco e sem mudar o contrato: `GET /logs/?busca=` continua igual, só acha mais.
- Nenhuma tela muda de aparência nesta etapa. Diferença visual é defeito.
- `src/design-system/**` e `src/components/ui/**` não se editam.
- Nunca abrir `npm run dev` (API de produção); usar `npm run dev:simulado`.
- Repositório público; `git add` por caminho; commit na `main` com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`; push no fim. Ordem: API, depois front.
- Verificação padrão, de `frontend/`: `npx tsc -b --noEmit`, `npx vitest run` e `npm run build`, em paralelo, sem erro (hoje 622 testes; API 218).

## O que sai, e por quê

| Item | Situação |
|---|---|
| `ModalTrocarSenha`, `ModalObservacoes`, `SolicitacaoComprasModal`, `EmConstrucao` | Nenhuma tela usa. Os dois últimos vieram de outro sistema |
| `fundo.png` (2 MB) e `fundo.jpeg` | Fundo do login antigo; ninguém importa |
| `darkGray`, `mediumGray`, `lightGray`, `accentGray` e a `safelist` do Tailwind | Só serviam às telas antigas |
| `@tailwindcss/vite`, `@tailwindcss/postcss`, `@types/xlsx` | Nada importa; os dois primeiros são da versão 4 do Tailwind, e o projeto usa a 3.4 |
| Em `controlapi.ts`: `removeAuthToken`, `getTransferencia`, `updateTransferencia`, `updateBaixa`, `listItensInventario`, `adicionarItemInventario`, `adicionarItensBulkInventario`, `removerItemInventario`, `getAnexo` | Sem uso. As rotas da API ficam |
| Tipos `BaixaAprovar`, `BaixaRejeitar`, `InventarioFinalizar`, `ItemInventarioCreate`, `ItemInventarioBulkCreate` | Sem uso |
| `lerFiltros` e `escreverFiltros` de `lib/patrimonios.ts` | Só o teste usa; a tela usa `useListaNoEndereco`. O teste passa a exercitar `lerDoEndereco`/`escreverNoEndereco` com os mesmos casos |
| `BACKEND_TODO.md` | Lista antiga de tarefas da API, com receitas genéricas. O que ainda vale vai para o Erick na mensagem final, não para o repositório |

**Fica:** `LogoMicrosoft.tsx` (cores oficiais da marca) e `lib/etiqueta.ts` (etiqueta impressa, sempre branca) são exceções escritas na trava, com o motivo.

## Review Focus

1. Classe de cor que só existia por causa da `safelist` ou das cores antigas: nenhuma tela perde estilo.
2. Tirar dependência não muda a versão das outras no `package-lock.json`.
3. Buscar no log "e-mail", "alteração", "USUÁRIO" e "patrimônio" acha o que a tela mostra com esse nome, com ou sem acento, e a contagem bate com as páginas.
4. Clicar duas vezes depressa em "Próxima" no log avança duas páginas, sem passar da última.
5. Arquivo novo com cor fixa reprova na trava sem ninguém precisar cadastrá-lo.

---

### Task 1: Busca do log pelo nome que a tela mostra (depende do OK do Erick)

**Files:** Create `backend/app/utils/nomes_do_log.py`; Modify `backend/app/api/logs_auditoria.py`, `backend/tests/test_logs_e_exclusoes.py`, `frontend/src/lib/logs.ts` (+test), `frontend/src/hooks/useLogs.ts`, `frontend/src/pages/Logs.test.tsx`, `frontend/simulado/servidor.ts` (+test)

**Interfaces:**
- API: `codigos_com_nome(busca: str) -> tuple[list[str], list[str]]` (ações, entidades) — códigos cujo nome legível contém o texto, sem ligar para acento nem caixa. A busca soma `acao IN` e `entidade IN` ao que já faz.
- Front: `termoDaBusca` sai; o texto vai como foi digitado (só `trim`). `nomeDaAcao` ganha `criar_baixa`, `aprovar_baixa`, `rejeitar_baixa`, `criar_transferencia`, `excluir_transferencia`, e `nomeDaEntidade` ganha `baixa` e `transferencia` (registros antigos do front), iguais nos dois lados.

- [ ] **Step 1: Testes que falham.** API: `e-mail`, `Alteração`, `alteracao de` acham `alteracao_de_email`; `Usuário` e `usuario` acham `users`; `Patrimônio` acha registro de entidade `patrimonios` cuja ação não tem a palavra; busca por pessoa continua; `total` igual à soma das páginas; busca só com espaços é como sem busca. Front: o termo vai como digitado; nomes antigos traduzidos.
- [ ] **Step 2: Ver falhar. Step 3: Implementar. Step 4: Ver passar** (suíte da API e verificação padrão).
- [ ] **Step 5: Commit** — `fix: busca do log acha pelo nome que a tela mostra`

### Task 2: Páginas do log em cliques rápidos

**Files:** Modify `frontend/src/hooks/useLogs.ts`, `frontend/src/pages/Logs.test.tsx`

- [ ] **Step 1: Testes que falham:** dois cliques em "Próxima" antes da resposta levam à página 3; na penúltima, dois cliques param na última; trocar de página depressa com respostas fora de ordem mostra a última pedida.
- [ ] **Step 2–4:** enquanto busca, `pagina` é a pedida, limitada à última conhecida; depois, a que veio.
- [ ] **Step 5: Commit** — `fix: cliques rápidos na paginação do log não se perdem`

### Task 3: Trava para `src/` inteiro e remoção do visual antigo

**Files:** Modify `src/test/padroes.test.ts`, `tailwind.config.js`, `src/services/controlapi.ts`, `src/types/{baixas,inventarios}.types.ts`, `src/lib/patrimonios.ts` (+test), `src/context/dadosCompartilhados.test.tsx`, `package.json`, `package-lock.json`; Delete os arquivos da tabela.

- [ ] **Step 1:** `MIGRADOS` vira uma varredura de `src/**/*.{ts,tsx}`, fora `components/ui`, `design-system`, testes e as duas exceções. Rodar: reprova exatamente nos arquivos antigos.
- [ ] **Step 2:** Guardar o CSS gerado pelo build de antes. Apagar, tirar cores, `safelist` e dependências (`npm uninstall`).
- [ ] **Step 3:** Comparar o CSS: só podem ter sumido classes dos arquivos apagados e da `safelist`. Conferir o lock.
- [ ] **Step 4:** Em `dadosCompartilhados.test.tsx`, a asserção de `createLog` (que não pode falhar) sai.
- [ ] **Step 5:** Verificação padrão e commit — `chore: remove o que sobrou do visual antigo`

### Task 4: Documentação, conferência e publicação

- [ ] **Step 1:** `frontend/README.md` reescrito curto e verdadeiro: rodar, testar, estrutura, design system, deploy; sem repetir o `CLAUDE.md` (hoje cita Recharts, `File Saver`, `public/`, licença e perfis que não existem). `CLAUDE.md`: sai "Redesign em andamento", entra a regra da trava em "Visual"; perfis corrigidos para os quatro que existem. `BACKEND_TODO.md` sai.
- [ ] **Step 2:** No simulado, todas as telas a 1366 e 390, claro e escuro, comparadas com antes.
- [ ] **Step 3:** Revisão independente, um passe de correção, push, publicar API → conferir → front, conferência só de leitura.
