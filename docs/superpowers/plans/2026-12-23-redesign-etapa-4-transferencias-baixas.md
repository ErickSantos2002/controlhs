# Redesign, etapa 4: Transferências e Baixas — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refazer as listas de Transferências e Baixas e as janelas delas no design system, com uma janela só para aprovar e rejeitar (`DecisaoModal`).

**Architecture:** As duas listas seguem o molde de `pages/Patrimonios.tsx`: regras puras em `lib/`, filtro, ordem e página no endereço. O que as três listas têm igual sai de Patrimônios para um hook e um arquivo de peças. Os contexts ficam só com dados, gravações e permissões. As janelas passam para o `Modal` do kit e nunca ficam empilhadas entre si.

**Tech Stack:** React 19, TypeScript, Tailwind 3.4, react-router-dom 6, react-hot-toast, lucide-react, xlsx, vitest + jsdom. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-23-redesign-design-system-design.md` (seções 5.4, 5.5, 5.6, 7 e 9).

## Global Constraints

- Nenhuma mudança em `backend/`, banco ou contrato da API. Se algo parecer exigir, parar e perguntar.
- Código, comentários, interface e commits em português do Brasil. Sem emoji na interface.
- Em arquivo migrado: nenhum hexadecimal, `dark:`, cor crua do Tailwind, `white` ou `black`; texto de no mínimo 12px; nada animando em laço além do carregando; nenhum `window.confirm`, `window.prompt` ou `alert`.
- Permissões como hoje. Transferência: criar, todos (Administrador e Gestor para qualquer bem ativo; os outros, só os seus); aprovar e rejeitar, Administrador e Gestor do setor de origem ou destino; efetivar, Administrador e Gestor; excluir, Administrador. Baixa: criar, Administrador e Gerente; aprovar e rejeitar, só Administrador.
- Rejeitar exige motivo de no mínimo 10 caracteres, sem contar espaços nas pontas, nas duas.
- "Limpar" volta ao padrão do perfil. O usuário comum tem o responsável travado nele.
- A 390px a página não rola de lado; só a tabela, na própria moldura.
- `src/design-system/**` e `src/components/ui/**` não se editam.
- **Nunca abrir `npm run dev`** (API de produção). Usar `npm run dev:simulado`.
- Repositório público: dados de teste inventados. `git add` por caminho, nunca `-A`.
- Commit na `main`, terminando com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Push no fim, depois da revisão. Publicação do front já autorizada pelo Erick durante o recesso.
- Comandos rodam de dentro de `frontend/`. "Verificação padrão" = `npx tsc -b --noEmit`, `npx vitest run` e `npm run build`, em paralelo, sem erro (hoje são 344 testes).

## O que as telas fazem hoje (conferir item a item no fim)

| Transferências hoje | Na tela nova |
|---|---|
| Atualizar, Exportar, Nova Transferência | Mantém; só "Nova transferência" é primário |
| Números: total, pendentes, aprovadas e rejeitadas no mês, de todas | Mantém, numa faixa baixa |
| Busca por bem e motivo | Mantém e ganha ID e série do bem e nome do setor |
| Status, setor (origem ou destino) | À vista |
| Responsável (origem ou destino), patrimônio, período | Em "Mais filtros" |
| Colunas: ID, bem, setor de → para, responsável de → para, data, status, aprovador, ações | Mantém |
| Ordenar por ID, bem, data e status; começa pelo ID mais novo | Mantém |
| Excel com 15 colunas, aba `Transferencias`, `transferencias_AAAA-MM-DD.xlsx` | Mantém |
| Linha: ver, aprovar, rejeitar, efetivar (com pergunta), excluir (com pergunta) | Ver vira o clique na linha e o nome do bem; as outras ficam |
| Criar em 3 passos: bem, destino e motivo, confirmação | Mantém os passos, as validações e os textos |
| Detalhes: bem com série e valor, movimentação, solicitação, decisão, histórico de datas, aviso da situação | Mantém |

| Baixas hoje | Na tela nova |
|---|---|
| Atualizar, Exportar, Nova Baixa | Mantém |
| Números: total, pendentes, aprovadas e rejeitadas no mês | Mantém |
| Busca por bem e motivo; status, tipo | À vista; a busca ganha ID e série |
| Patrimônio | Em "Mais filtros" |
| Colunas: ID, bem, tipo, status, responsável pela decisão, ações; ordena por ID | Mantém |
| Excel com 6 colunas, aba `Baixas`, `baixas_AAAA-MM-DD.xlsx` | Mantém |
| Linha: ver, aprovar | Ganha rejeitar |
| Criar: bem não baixado, tipo, motivo obrigatório | Mantém |
| Detalhes: bem, decisão, motivos, anexos (enviar, baixar, excluir) | Mantém e mostra a data do pedido e a observação de quem aprovou |

## Defeitos de hoje que esta etapa corrige

1. **O motivo da rejeição de uma transferência não aparece nos detalhes.** A seção só abre com aprovador, e a API não grava quem rejeitou.
2. **Rejeitar transferência com motivo curto derruba a tela:** a API recusa com uma lista, e a janela tenta desenhá-la.
3. **O último dia do período fica de fora** do filtro, por causa do fuso.
4. **"Aprovadas" e "Rejeitadas (mês)" contam pela data do pedido**, não pela da decisão.
5. **Aprovar baixa pela lista age com um clique**, sem pergunta.
6. **Filtrar Baixas estando na página 3** pode mostrar uma lista vazia.
7. **A janela de rejeição promete avisar o solicitante.** O sistema não manda aviso; o texto sai.

## Decisões tomadas neste plano

1. **O detalhe fecha quando a decisão abre.** Uma janela por vez: as do kit fecham todas juntas com Esc. A única sobreposição é a pergunta de excluir anexo dentro da baixa, tratada na Tarefa 3.
2. **O detalhe aberto pelo Histórico do bem continua só de consulta.** Decidir é na tela de cada uma.
3. **Um bem com baixa pendente não aceita outra** na janela "Nova baixa", como já é em transferências. Hoje dá para pedir duas.
4. **Efetivar e excluir perguntam numa janela do sistema** (`ConfirmDialog`), com a falha escrita dentro dela.
5. **Se outra pessoa decidiu antes,** a janela mostra o motivo da recusa e a lista se atualiza por trás.
6. **Transferência rejeitada não diz por quem**, porque a API não guarda. Mostra a data e o motivo.

Fora, até o Erick decidir: quem pode excluir anexo e a opção "Baixado" ao editar um bem.

## Review Focus

1. Outra pessoa aprovou enquanto a janela estava aberta: a recusa aparece por extenso, sem quebrar a tela, e a lista mostra a situação nova. (Tarefa 2)
2. Esc com a pergunta de excluir anexo aberta dentro da baixa: fecha só a pergunta. (Tarefa 3)
3. Duplo clique em "Aprovar" ou "Solicitar transferência": grava uma vez. (Tarefas 2 e 4)
4. Bem, setor ou pessoa apagados do cadastro depois do registro: a lista, os detalhes e o Excel abrem, com `#id` no lugar do nome. (Tarefas 1, 3 e 5)
5. Motivo muito longo ou sem espaços: quebra a linha e não estoura a janela a 390px. (Tarefas 3 e 6)

## Arquivos

| Arquivo (em `frontend/`) | Papel |
|---|---|
| `src/lib/filtros.ts` | Ler e escrever filtros e ordem no endereço, para qualquer lista |
| `src/lib/transferencias.ts`, `src/lib/baixas.ts` | Filtro padrão, recorte, ordem, números, linhas do Excel |
| `src/hooks/useListaNoEndereco.ts` | Filtro, ordem e página de uma lista |
| `src/hooks/useNomes.ts` | Nome de bem, setor e pessoa por ID |
| `src/components/PecasDaLista.tsx` | Faixa de números, botão de ação da linha, carregando, erro e vazio |
| `src/components/DecisaoModal.tsx` | Aprovar e rejeitar, transferência e baixa |
| `src/components/{Transferencia,Baixa}{Modal,Detalhes}.tsx` | Reescritos no kit |
| `src/pages/{Transferencias,Baixas}.tsx` | Reescritas |
| `src/context/{Transferencias,Baixas}Context.tsx` | Perdem filtro, ordem, números e lista filtrada |
| `simulado/servidor.ts` | Grava transferências e baixas em memória |

Sai: `src/components/TransferenciaAprovacao.tsx`.

---

### Task 1: Regras puras e peças comuns das listas

**Files:**
- Create: `src/lib/filtros.ts`, `src/lib/transferencias.ts`, `src/lib/baixas.ts`, `src/hooks/useListaNoEndereco.ts`, `src/hooks/useNomes.ts`, `src/components/PecasDaLista.tsx`
- Modify: `src/lib/patrimonios.ts`, `src/pages/Patrimonios.tsx`, `src/components/patrimonios/HistoricoDoBem.tsx` (passam a usar as peças), `src/test/padroes.test.ts`
- Test: `src/lib/filtros.test.ts`, `src/lib/transferencias.test.ts`, `src/lib/baixas.test.ts`, `src/hooks/useNomes.test.tsx`

**Interfaces:**
- Produces:
  - `filtros`: `type Validos<F> = { [C in keyof F]: (v: string) => boolean }`; `ehId`, `ehData`, `normalizar` (hoje em `patrimonios.ts`); `lerDoEndereco<F>(q: URLSearchParams, padrao: F, validos: Validos<F>, travados?: (keyof F)[]): F`; `escreverNoEndereco<F>(f: F, padrao: F): URLSearchParams`; `type Ordem<C extends string> = { campo: C; direcao: 'asc' | 'desc' }`; `lerOrdem<C extends string>(texto: string | null, campos: readonly C[], padrao: Ordem<C>): Ordem<C>`; `diaLocal(momento?: string | null): string` (`AAAA-MM-DD` no fuso de quem lê, ou `''`)
  - `transferencias`: `interface FiltrosDeTransferencia { busca; status; setor; responsavel; patrimonio; de; ate: string }`; `filtrosPadraoT(p: Pessoa): FiltrosDeTransferencia`; `VALIDOS_T: Validos<FiltrosDeTransferencia>`; `recortarTransferencias(lista: Transferencia[], f: FiltrosDeTransferencia, nomes: Nomes): Transferencia[]`; `CAMPOS_T = ['id', 'patrimonio', 'data', 'status']`; `ordenarTransferencias(lista, ordem, nomes)`; `contarTransferencias(lista, hoje?: Date): Contagem`; `linhasDoExcelT(lista, nomes): Record<string, string | number>[]`
  - `baixas`: os mesmos com `B`: `interface FiltrosDeBaixa { busca; status; tipo; patrimonio: string }`, `FILTROS_PADRAO_B`, `VALIDOS_B`, `recortarBaixas`, `CAMPOS_B = ['id']`, `ordenarBaixas`, `contarBaixas`, `linhasDoExcelB`
  - `interface Contagem { total; pendentes; aprovadasNoMes; rejeitadasNoMes: number }`, em `filtros.ts`
  - `useNomes(): Nomes`, com `interface Nomes { bem(id?: number | null): string; serie(id?: number | null): string; setor(id?: number | null): string; pessoa(id?: number | null): string }`. Sem ID: `'—'`; fora do cadastro: `#id`; `serie` vazia: `''`. Sai de dentro de `HistoricoDoBem`.
  - `useListaNoEndereco<F, C extends string>({ padrao, validos, travados, campos, ordemPadrao }): { filtros: F; ordem: Ordem<C>; pedida: number; diferentes: (keyof F)[]; filtrar(m: Partial<F>): void; ordenarPor(c: C): void; irPara(pagina: number): void; limpar(): void }`; sempre com `replace: true`, e mudar filtro ou ordem volta à página 1
  - `PecasDaLista`: `Numeros({ rotulo, itens }: { rotulo: string; itens: [string, string][] })`, `AcaoDaLinha({ rotulo, icone, aoClicar })`, `EstadoDaLista({ erro, carregando, vazio, aoTentar, children }: { erro: string | null; carregando: boolean; vazio: string | null; aoTentar(): void; children: ReactNode })`, `FIXA` (a classe da coluna Ações)

- [ ] **Step 1: Escrever os testes que falham** (`process.env.TZ = 'America/Sao_Paulo'`)

```ts
// filtros
expect(diaLocal('2026-12-23T01:00:00Z')).toBe('2026-12-22');
expect(lerOrdem('-nome', ['id', 'nome'], { campo: 'id', direcao: 'asc' })).toEqual({ campo: 'nome', direcao: 'desc' });
expect(lerOrdem('xyz', ['id'], { campo: 'id', direcao: 'desc' })).toEqual({ campo: 'id', direcao: 'desc' });

// transferências
expect(filtrosPadraoT(gestor)).toMatchObject({ setor: '2', responsavel: 'todos' });
expect(filtrosPadraoT(comum)).toMatchObject({ setor: 'todos', responsavel: '4' });
// setor e responsável batem na origem OU no destino
// feita às 22h do dia 23 (01:00Z do dia 24): entra em { de: '2026-12-23', ate: '2026-12-23' }
// busca acha por '0007', pela série, pelo nome do setor de destino e ignora acento
// contar: pedida em novembro e aprovada em dezembro conta em dezembro; concluída conta como aprovada
// Excel: 15 colunas na ordem de hoje; bem apagado vira '#9'; rejeitada traz o motivo e Aprovador '-'

// baixas
// contar usa data_aprovacao e data_rejeicao; Excel: 6 colunas, Responsável é quem aprovou ou rejeitou
// tipo desconhecido aparece como veio; motivo nulo não quebra a busca
```

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/lib src/hooks`. Esperado: FAIL, módulos não encontrados.
- [ ] **Step 3: Implementar** as regras e as peças com as assinaturas acima. No Excel, vazio segue como hoje: `'N/A'`, ou `'-'` em Aprovador, Motivo Rejeição, Observações e no Responsável da baixa.
- [ ] **Step 4: Levar Patrimônios e o Histórico para as peças**, sem mudar comportamento: os testes de `Patrimonios.test.tsx`, `patrimonios.test.ts` e `HistoricoDoBem.test.tsx` passam sem edição.
- [ ] **Step 5: Rodar e ver passar**, com `components/PecasDaLista.tsx` em `MIGRADOS`, e a verificação padrão.
- [ ] **Step 6: Commit** — `refactor: regras e peças comuns das listas, para Transferências e Baixas`

### Task 2: `DecisaoModal` e API simulada

**Files:**
- Create: `src/components/DecisaoModal.tsx`
- Modify: `simulado/servidor.ts`, `src/test/padroes.test.ts`
- Test: `src/components/DecisaoModal.test.tsx`, `simulado/servidor.test.ts`

**Interfaces:**
- Consumes: `useNomes`, `mensagemDeErro`, `aprovarTransferencia`, `rejeitarTransferencia`, `aprovarBaixa`, `rejeitarBaixa` e `atualizar` dos contexts
- Produces: `type Pedido = { tipo: 'transferencia'; dado: Transferencia } | { tipo: 'baixa'; dado: Baixa }`; `DecisaoModal({ pedido, decisao, aoFechar }: { pedido: Pedido | null; decisao: 'aprovar' | 'rejeitar'; aoFechar(): void })`. `pedido` nulo deixa fechada; fecha sozinha quando dá certo, com aviso.

- [ ] **Step 1: Escrever os testes que falham**
  - Janela: "mostra bem, de → para e motivo" e, na baixa, bem, tipo e motivo; "aprovar transferência leva a observação e efetivar"; "aprovar baixa avisa que o bem passa a constar como baixado"; "rejeitar com 9 letras, ou 10 contando espaços, explica e não chama a API"; "rejeitar manda o motivo sem espaços nas pontas"; "dois cliques gravam uma vez"; "recusa da API aparece na janela, que continua aberta, e a lista é atualizada"; "recusa em forma de lista mostra a frase padrão, sem quebrar"; "abrir para outro pedido começa em branco".
  - Simulado: criar, aprovar (com e sem efetivar), rejeitar, efetivar e excluir transferência; criar, aprovar e rejeitar baixa; efetivar muda setor e responsável do bem; aprovar baixa marca `baixado`; recusas com os textos da API (já aprovada, já processada, pendente repetida, motivo curto como 422 em lista, perfil sem permissão como 403); motivo ou observação `falha` responde 500.
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/components/DecisaoModal.test.tsx simulado`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Títulos: "Aprovar transferência #5", "Rejeitar baixa #3". Botões: Cancelar e "Aprovar" ou "Rejeitar" (perigo). Campos: "Observações (opcional)" e "Motivo da rejeição". Erro do motivo: "Explique o motivo em pelo menos 10 caracteres." Caixa: "Efetivar automaticamente", com a dica "O bem muda de setor e de responsável na hora." Sem ela, o texto diz que a transferência fica aguardando a efetivação.
- [ ] **Step 4: Rodar e ver passar**, com o arquivo em `MIGRADOS`, e a verificação padrão.
- [ ] **Step 5: Commit** — `feat: uma janela só para aprovar e rejeitar; simulado grava transferências e baixas`

### Task 3: Janelas de detalhe

**Files:**
- Modify: `src/components/TransferenciaDetalhes.tsx`, `src/components/BaixaDetalhes.tsx` (reescritos), `src/components/AnexosSection.tsx`, `src/components/patrimonios/HistoricoDoBem.tsx`, `src/test/padroes.test.ts`
- Test: `src/components/detalhes.test.tsx`

**Interfaces:**
- Consumes: `useNomes`, `SeloDeStatus`, `dataEHora`, `emReais`, `podeAprovar` e `podeEfetivar`
- Produces:
  - `TransferenciaDetalhes({ transferencia, aoFechar, aoDecidir?, aoEfetivar? }: { transferencia: Transferencia | null; aoFechar(): void; aoDecidir?(d: 'aprovar' | 'rejeitar'): void; aoEfetivar?(): void })`
  - `BaixaDetalhes({ baixa, aoFechar, aoDecidir? })`, no mesmo formato
  - Sem `aoDecidir` e `aoEfetivar`, só consulta
  - `AnexosSection` ganha `aoAbrirJanela?(aberta: boolean): void`, chamada quando a pergunta de excluir abre e fecha

- [ ] **Step 1: Escrever os testes que falham:** "transferência rejeitada mostra data e motivo, mesmo sem aprovador"; "aprovada mostra quem, quando e a observação"; "só o setor muda: responsável aparece como mantido"; "pendente, aprovada e concluída explicam o que falta"; "botões por perfil e situação" (gestor de outro setor não vê aprovar; gerente não vê aprovar baixa; rejeitada não tem botão); "sem as funções, nenhum botão de decisão"; "baixa mostra a data do pedido, a observação e os anexos"; "Esc na pergunta de excluir anexo fecha só a pergunta; o Esc seguinte fecha a baixa"; "bem, setor e pessoa apagados aparecem como `#id`".
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/components/detalhes.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** com `Modal size="xl"`. Em `BaixaDetalhes`, um `ref` guarda o que `aoAbrirJanela` avisou, e o `onClose` do `Modal` não faz nada enquanto a pergunta estiver aberta (a janela de baixo recebe o Esc primeiro). Textos longos com `break-words`.
- [ ] **Step 4: Ajustar o Histórico do bem** às assinaturas novas, com o comentário certo: a API não guarda quem rejeitou uma transferência.
- [ ] **Step 5: Rodar e ver passar**, com os dois arquivos em `MIGRADOS`, e a verificação padrão. As páginas antigas chamam as assinaturas novas até as Tarefas 5 e 6.
- [ ] **Step 6: Commit** — `feat: detalhes de transferência e baixa no design system, com o motivo da rejeição`

### Task 4: Janelas de criar

**Files:**
- Modify: `src/components/TransferenciaModal.tsx`, `src/components/BaixaModal.tsx` (reescritos), `src/pages/{Transferencias,Baixas}.tsx` (chamada), `src/test/padroes.test.ts`
- Test: `src/components/novaTransferencia.test.tsx`, `src/components/novaBaixa.test.tsx`

**Interfaces:**
- Consumes: `createTransferencia`, `verificarTransferenciaPendente`, `createBaixa`, `baixas`, `SeletorDaLista`, `calcularStatusBaixa`, `useAuth`
- Produces: `TransferenciaModal({ aberto, aoFechar }: { aberto: boolean; aoFechar(): void })`; `BaixaModal({ aberto, aoFechar })`. Fecham sozinhas quando dá certo, com aviso.

- [ ] **Step 1: Escrever os testes que falham**
  - Transferência: "usuário comum e gerente só veem os próprios bens; gestor vê todos os ativos"; "bem baixado não aparece"; "bem com transferência pendente não passa do primeiro passo"; "o passo 2 mostra o setor e o responsável atuais e não os oferece como destino"; "sem destino, ou com motivo de 9 letras, não avança e diz por quê"; "só o responsável muda: o setor vai vazio"; "Voltar guarda o que foi preenchido"; "trocar o bem depois de voltar limpa o destino"; "dois cliques gravam uma vez"; "a recusa da API aparece na janela e nada se perde"; "sem bem para transferir, a janela diz".
  - Baixa: "bem baixado não aparece"; "bem com baixa pendente é recusado com explicação"; "bem e motivo obrigatórios, cada erro no seu campo"; "grava e fecha com aviso"; "recusa da API fica na janela".
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/components/novaTransferencia.test.tsx src/components/novaBaixa.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** "Passo 1 de 3" no topo, lido pelo leitor de tela ao mudar. O bem aparece no seletor como `nome (série)`. O último botão é "Solicitar transferência"; o da baixa, "Solicitar baixa", porque ela ainda passa por aprovação. O perfil vem de `useAuth`, não do `localStorage`.
- [ ] **Step 4: Rodar e ver passar**, com os dois arquivos em `MIGRADOS`, e a verificação padrão.
- [ ] **Step 5: Commit** — `feat: janelas de nova transferência e nova baixa no design system`

### Task 5: Lista de Transferências

**Files:**
- Modify: `src/pages/Transferencias.tsx` (reescrita), `src/context/TransferenciasContext.tsx`, `src/types/transferencias.types.ts`, `src/context/dadosCompartilhados.test.tsx`, `src/router.tsx`, `src/router.test.tsx`, `src/test/padroes.test.ts`
- Delete: `src/components/TransferenciaAprovacao.tsx`
- Test: `src/pages/Transferencias.test.tsx`

**Interfaces:**
- Consumes: tudo das Tarefas 1 a 4, `BarraDeFiltros`, `ConfirmDialog`
- Produces: rota `/transferencias` fora de `TelaAntiga`; endereço com `busca`, `status`, `setor`, `responsavel`, `patrimonio`, `de`, `ate`, `ordem`, `pagina`, que a etapa 5 usa nos links de pendência (`setor=todos` vale mais que o padrão do gestor)

- [ ] **Step 1: Escrever os testes que falham:** colunas e linhas, a mais nova primeiro; filtros lidos do endereço e escritos nele; "gestor começa no setor dele, `setor=todos` mostra tudo e Limpar volta ao setor"; "usuário comum: responsável travado, e `responsavel=1` no endereço não vale"; "filtrar na última página volta à primeira"; "os números contam todas, com ou sem filtro"; "clicar na linha ou no nome abre os detalhes; clicar em Aprovar não"; "decidir pelos detalhes fecha um e abre o outro"; "aprovar muda a linha e o número de pendentes sem recarregar a tela"; "efetivar pergunta, grava e muda o bem"; "falha ao efetivar ou excluir fica escrita na pergunta"; botões por perfil e situação; Excel com as 15 colunas de tudo o que está filtrado; vazio com e sem filtro; erro com Tentar novamente.
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/pages/Transferencias.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** no molde de `pages/Patrimonios.tsx`. O nome do bem é um botão. Pergunta de efetivar: "O bem passa para o novo setor e responsável." Pergunta de excluir: "Excluir a transferência #5 de "Mesa"? Não dá para desfazer."
- [ ] **Step 4: Enxugar o context e os tipos:** saem filtros, ordenação, `kpis`, `transferenciasFiltradas`, `restaurarFiltros`, `STATUS_COLORS`, `STATUS_LABELS` e os tipos sem uso. Os testes de filtro de `dadosCompartilhados.test.tsx` já estão cobertos em `lib/` e na tela e saem de lá; os de troca de usuário ficam.
- [ ] **Step 5: Rodar e ver passar**, com a página em `MIGRADOS`, e a verificação padrão.
- [ ] **Step 6: Commit** — `feat: lista de transferências no design system, com filtros no endereço`

### Task 6: Lista de Baixas

**Files:**
- Modify: `src/pages/Baixas.tsx` (reescrita), `src/context/BaixasContext.tsx`, `src/types/baixas.types.ts`, `src/context/dadosCompartilhados.test.tsx`, `src/router.tsx`, `src/router.test.tsx`, `src/test/padroes.test.ts`
- Test: `src/pages/Baixas.test.tsx`

**Interfaces:**
- Consumes: tudo das Tarefas 1 a 4
- Produces: rota `/baixas` fora de `TelaAntiga`; endereço com `busca`, `status`, `tipo`, `patrimonio`, `ordem`, `pagina`

- [ ] **Step 1: Escrever os testes que falham:** colunas e linhas; filtros no endereço; "Administrador aprova e rejeita pela lista e pelos detalhes, sempre passando pela janela"; "Gerente cria e não decide; Gestor e Usuário só veem"; "aprovar marca o bem como baixado também em Patrimônios"; "filtrar na última página volta à primeira"; Excel com as 6 colunas; vazio e erro; "motivo de 300 letras sem espaço não alarga a janela" (classe `break-words`).
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/pages/Baixas.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** no mesmo molde, com o tipo em texto simples, e enxugar o context e os tipos como na Tarefa 5 (saem também `TIPO_BAIXA_COLORS` e o filtro de solicitante, que não fazia nada).
- [ ] **Step 4: Rodar e ver passar**, com a página em `MIGRADOS`, e a verificação padrão.
- [ ] **Step 5: Commit** — `feat: lista de baixas no design system, com rejeição pela lista`

### Task 7: Conferência, documentação e revisão

**Files:**
- Modify: `CLAUDE.md` (o que o simulado grava; `useListaNoEndereco` no modelo de lista), `frontend/README.md` se citar algo que mudou

- [ ] **Step 1:** `npm run dev:simulado` e percorrer no navegador, em 1366px e 390px, claro e escuro, com os quatro usuários: as duas tabelas "O que as telas fazem hoje" item a item; o caminho inteiro de uma transferência (pedir, aprovar, efetivar, ver no Histórico do bem) e de uma baixa (pedir, anexar, aprovar, bem baixado); rejeitar as duas; `falha` em cada gravação; tudo de novo só com o teclado.
- [ ] **Step 2:** Esperado: nenhum erro novo no console, nenhuma rolagem lateral da página, ações da tabela inteiras a 1366px.
- [ ] **Step 3:** Atualizar os documentos e commit `docs: listas no endereço e API simulada da etapa 4`.
- [ ] **Step 4:** Revisão independente da etapa inteira, um passe de correção, push, publicar só o front e conferir em produção só com leitura.
