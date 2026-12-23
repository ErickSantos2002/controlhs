# Redesign, etapa 2: conferência de inventário — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refazer `/inventarios/:id/conferencia` no design system, com busca pela etiqueta, situação gravada num toque e uso confortável no celular e com leitor de código de barras.

**Architecture:** As regras puras (ID da etiqueta, filtro, contagem) ficam em `lib/conferencia.ts`. O hook `useConferencia` carrega a sessão e grava com atualização otimista e volta em caso de falha. A página cuida de busca, foco e janelas; cada item é um componente memorizado. `SeloDeStatus` e `ConfirmDialog` nascem aqui para as próximas etapas usarem.

**Tech Stack:** React 19, TypeScript, Tailwind 3.4, react-hot-toast, lucide-react, vitest + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-23-redesign-design-system-design.md` (seções 5.1, 7 e 9).

## Global Constraints

- Nenhuma mudança em `backend/`, banco ou contrato da API. Nenhuma dependência nova.
- Código, comentários, interface e commits em português do Brasil. Sem emoji na interface.
- Em arquivo migrado: nenhum hexadecimal, `dark:`, cor crua do Tailwind, `white` ou `black`; texto de no mínimo 12px; nada animando em laço além do carregando; nenhum `window.confirm`, `window.prompt` ou `alert`.
- Botões de situação com pelo menos 44px de altura (`min-h-11`); nenhuma rolagem lateral a 390px.
- Conferir, finalizar e cancelar: só Administrador e Gerente, com a sessão `em_andamento`, como hoje.
- `src/design-system/**` e o kit em `src/components/ui/**` não se editam.
- **Nunca abrir `npm run dev`** (API de produção). Usar `npm run dev:simulado`.
- Repositório público: dados de teste inventados. `git add` por caminho, nunca `-A`.
- Commit na `main`, terminando com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Push no fim da etapa, depois da revisão. Publicar só com o OK do Erick.
- Comandos rodam de dentro de `frontend/`. "Verificação padrão" = `npx tsc --noEmit -p .`, `npm test` e `npm run build`, em paralelo, sem erro (hoje são 103 testes).

## O que a tela faz hoje (conferir item a item no fim)

| Hoje | Na tela nova |
|---|---|
| Voltar para Inventários | Mantém |
| Título e descrição da sessão | Mantém |
| Números: total, encontrados, não encontrados, divergências, conferidos | Mantém, numa faixa baixa, com barra de progresso |
| Busca por nome e série, por trecho | Mantém e ganha ID exato |
| Filtro por situação, sem "Pendente" | Mantém e ganha "Pendente" |
| Contagem "Itens do Inventário (n)" | Mantém |
| Nome, série, situação, data da conferência, observação | Mantém e ganha o ID (`#0123`) |
| Editar situação e observação juntas, com Salvar e Cancelar | Situação num toque; observação com Salvar e Cancelar próprios |
| Finalizar, com observação final opcional e aviso de pendentes | Mantém |
| Cancelar inventário, com confirmação do navegador | Mantém, com janela do sistema |
| Depois de finalizar ou cancelar, volta para a lista com aviso | Mantém |
| Quem não pode editar, ou sessão fechada: só consulta | Mantém |
| Carregando; erro com volta para a lista; lista vazia | Mantém |

## Decisões tomadas neste plano

O que o desenho não dizia e foi preenchido aqui, para o Erick corrigir se quiser:

1. **Zeros à esquerda.** A etiqueta imprime `0123` (a API de patrimônios devolve o ID com 4 dígitos), mas a conferência recebe o número `123`. A busca aceita `0123`, `123` e `#0123`, e a tela mostra `#0123`, igual à etiqueta.
2. **O leitor vence o filtro.** Etiqueta lida mostra o item mesmo que o filtro de situação o escondesse.
3. **Falha não passa batida.** Como o fluxo do leitor avança na hora, uma gravação que falha também fica listada num aviso fixo no topo até o bem ser gravado. Só o aviso de canto sumiria em segundos.
4. **Ordem fixa por ID.** Hoje a ordem vem do banco e pode mudar ao recarregar.
5. **Rascunho de observação sobrevive à busca.** Se houver rascunho ao finalizar, a janela avisa.
6. **Botões da janela de cancelar:** "Voltar" e "Cancelar inventário", para não haver dois "Cancelar".
7. **Sessão concluída ou cancelada** mostra o selo da situação ao lado do título.

## Review Focus

1. Leitura de um bem fora da sessão cujo número aparece dentro da série de outro: o aviso "não está neste inventário" aparece, para ninguém marcar o item errado. (Tarefa 4)
2. Leitor dispara Enter com o foco ainda num botão de situação: tocar na situação que já vale não grava de novo. (Tarefas 2 e 4)
3. Gravação falha depois de a tela já ter avançado para a próxima leitura: a pessoa sabe qual bem não gravou. (Tarefas 2 e 4)
4. Outra pessoa finaliza a sessão durante a conferência: a API recusa, o item volta ao que era e a mensagem dela aparece. (Tarefa 2)
5. Sessão com 400 itens: digitar na busca não trava, e um toque só redesenha o item tocado. (Tarefa 3)

## Arquivos

| Arquivo (em `frontend/`) | Papel |
|---|---|
| `simulado/servidor.ts` | Passa a aceitar, em memória, as escritas da conferência |
| `src/lib/conferencia.ts` | Regras puras: ID, filtro, contagem |
| `src/components/SeloDeStatus.tsx` | Rótulo e cor de cada situação |
| `src/components/ConfirmDialog.tsx` | Confirmação do sistema |
| `src/hooks/useConferencia.ts` | Carga, gravação otimista, falhas |
| `src/components/inventarios/ItemDaConferencia.tsx` | Um item da lista |
| `src/pages/InventarioConferencia.tsx` | A tela |
| `src/components/layout/AppLayout.tsx`, `src/router.tsx` | Rolagem ao trocar de página; tela sai de `TelaAntiga` |

`InventarioDetalhes` e `Inventarios` têm os próprios rótulos de situação e só passam para o `SeloDeStatus` na etapa 6.

---

### Task 1: Regras puras, selo e API simulada que grava

**Files:**
- Create: `src/lib/conferencia.ts`, `src/components/SeloDeStatus.tsx`
- Modify: `src/types/inventarios.types.ts` (`SituacaoItem` ganha `'pendente'`), `simulado/servidor.ts`
- Test: `src/lib/conferencia.test.ts`, `src/components/SeloDeStatus.test.tsx`, `simulado/servidor.test.ts`

**Interfaces:**
- Produces:
  - `lerIdDoBem(texto: string): number | null`
  - `mostrarIdDoBem(id: number): string` (`#0123`)
  - `interface Recorte { busca: string; situacao: SituacaoItem | 'todos'; bemLido: number | null; fixados: ReadonlySet<number> }` (`fixados` guarda `item.id`; `bemLido`, `patrimonio_id`)
  - `recortarItens(itens: ItemInventario[], recorte: Recorte): ItemInventario[]`
  - `contarItens(itens: ItemInventario[]): InventarioStats`
  - `SeloDeStatus({ dominio, status }: { dominio: 'inventario' | 'itemInventario'; status: string })`, e `STATUS[dominio][status]: { rotulo: string; variante: BadgeProps['variant'] }`

- [ ] **Step 1: Escrever os testes que falham**

```ts
const item = (id: number, nome: string, serie: string | null, situacao: SituacaoItem = 'pendente') =>
  ({ id: id + 1000, inventario_id: 1, patrimonio_id: id, situacao, criado_em: '', atualizado_em: '',
     patrimonio: { id, nome, numero_serie: serie } }) as ItemInventario;
const tudo = { busca: '', situacao: 'todos', bemLido: null, fixados: new Set<number>() } as const;
const ids = (r: ItemInventario[]) => r.map((i) => i.patrimonio_id);

it.each([['0123', 123], ['123', 123], [' #0123 ', 123], ['SN123', null], ['', null], ['0', null], ['12 3', null]])(
  'lê o ID em %j', (texto, id) => expect(lerIdDoBem(texto)).toBe(id));
it('mostra o ID como na etiqueta', () => {
  expect(mostrarIdDoBem(7)).toBe('#0007');
  expect(mostrarIdDoBem(12345)).toBe('#12345');
});

const lista = [item(30, 'Notebook', 'X12'), item(12, 'Mesa', null, 'encontrado'), item(120, 'Cadeira', 'AB')];
it('busca por ID é exata e vem antes de quem só tem o número na série', () =>
  expect(ids(recortarItens(lista, { ...tudo, busca: '0012' }))).toEqual([12]) );
it('busca por número acha também a série, com o ID exato primeiro', () =>
  expect(ids(recortarItens(lista, { ...tudo, busca: '12' }))).toEqual([12, 30]) );
it('busca por trecho do nome ignora maiúscula e acento', () =>
  expect(ids(recortarItens([item(1, 'Balança', null)], { ...tudo, busca: 'BALANCA' }))).toEqual([1]) );
it('sem busca, ordena pelo ID do bem', () => expect(ids(recortarItens(lista, tudo))).toEqual([12, 30, 120]));
it('filtro mantém o recém-marcado', () => {
  expect(ids(recortarItens(lista, { ...tudo, situacao: 'pendente' }))).toEqual([30, 120]);
  expect(ids(recortarItens(lista, { ...tudo, situacao: 'pendente', fixados: new Set([1012]) }))).toEqual([12, 30, 120]);
});
it('bem lido aparece sozinho, mesmo fora do filtro', () =>
  expect(ids(recortarItens(lista, { ...tudo, busca: '0012', bemLido: 12, situacao: 'pendente' }))).toEqual([12]) );
it('conta cada situação', () =>
  expect(contarItens(lista)).toEqual({ total_itens: 3, encontrados: 1, nao_encontrados: 0, divergencias: 0, conferidos: 0, pendentes: 2 }));
```

`SeloDeStatus`: "Pendente", "Encontrado", "Não encontrado", "Divergência" e "Conferido" para os cinco itens; "Em andamento", "Concluído" e "Cancelado" para a sessão; status desconhecido mostra o próprio texto, sem quebrar.

Simulado:

```ts
it('grava a conferência em memória, preservando o que não veio', () => {
  const antes = responder('GET', '/inventarios/1', null, 'simulado-admin').corpo as { itens: Item[] };
  const alvo = antes.itens.find((i) => i.situacao === 'divergencia')!;
  const r = responder('PUT', `/inventarios/1/itens/${alvo.id}`, { situacao: 'conferido' }, 'simulado-admin');
  expect(r.status).toBe(200);
  expect(r.corpo).toMatchObject({ situacao: 'conferido', observacoes: alvo.observacoes, conferido_por: 1 });
});
it('sessão fechada recusa a conferência', () => {
  const fechado = (responder('GET', '/inventarios/2/itens', null, 'simulado-admin').corpo as Item[])[0];
  expect(responder('PUT', `/inventarios/2/itens/${fechado.id}`, { situacao: 'conferido' }, 'simulado-admin').status).toBe(400);
  expect(responder('POST', '/inventarios/2/finalizar', {}, 'simulado-admin').status).toBe(400);
});
```

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run simulado src/lib src/components/SeloDeStatus.test.tsx`. Esperado: FAIL, módulos inexistentes e escrita com 501.
- [ ] **Step 3: Implementar.** Comparação de texto com `normalize('NFD')` sem os diacríticos. Variantes: encontrado `success`, não encontrado `danger`, divergência `warning`, conferido `info`, pendente `muted`; em andamento `info`, concluído `success`, cancelado `muted`. No simulado, `PUT /inventarios/{id}/itens/{item}` e `POST .../finalizar` e `.../cancelar` com as mesmas recusas da API (400 fora de `em_andamento`, 404 sem item); observação igual a `falha` responde 500, para conferir o erro no navegador; as outras escritas continuam 501. Reiniciar o servidor zera tudo.
- [ ] **Step 4: Rodar e ver passar**, com `npx tsc --noEmit -p .`.
- [ ] **Step 5: Commit** — `feat: regras da conferência, selo de status e escrita simulada`

### Task 2: Gravação otimista

**Files:**
- Create: `src/hooks/useConferencia.ts`
- Test: `src/hooks/useConferencia.test.tsx`

**Interfaces:**
- Consumes: `contarItens` (Tarefa 1); `getInventario`, `atualizarItemInventario`, `finalizarInventario`, `cancelarInventario` de `services/controlapi`.
- Produces: `useConferencia(id: number)` →
  `{ inventario: InventarioComItens | null; carregando: boolean; erro: string | null; numeros: InventarioStats; gravando: ReadonlySet<number>; falhas: ReadonlySet<number>; marcar(itemId: number, situacao: SituacaoItem): Promise<boolean>; salvarObservacao(itemId: number, texto: string): Promise<boolean>; finalizar(observacao: string): Promise<boolean>; cancelar(): Promise<boolean> }`.
  `marcar`, `salvarObservacao`, `finalizar` e `cancelar` têm identidade estável entre desenhos. Os conjuntos guardam `item.id`.

- [ ] **Step 1: Escrever os testes que falham** (componente de teste que expõe o hook; `controlapi` simulado com `vi.mock`, promessas controladas pelo teste)
  - `marcar` muda a situação e os números **antes** de a API responder, e chama a API com exatamente `{ situacao: 'encontrado' }`, sem `observacoes`.
  - Resposta da API substitui o item (quem conferiu e quando), preservando `patrimonio` se ela não o trouxer.
  - Falha: o item volta à situação, observação e data anteriores; os números também; devolve `false`; `falhas` contém o item; o aviso diz `Não gravou: #0012 Mesa.` seguido do `detail` da API, quando houver.
  - Nova gravação com sucesso tira o item de `falhas`.
  - Falha de um item não desfaz outro marcado no meio-tempo.
  - `marcar` com a situação atual devolve `true` sem chamar a API; com o item em `gravando`, devolve `false` sem chamar.
  - `salvarObservacao(id, '  texto ')` envia só `{ observacoes: 'texto' }`; texto vazio envia `{ observacoes: null }`.
  - Erro ao carregar: `erro` traz o `detail` da API ou "Não foi possível carregar o inventário."; `id` que não é número dá "Inventário não encontrado." sem chamar a API.
  - `finalizar('')` envia `{ observacoes_finais: null }`; falha avisa com o `detail` e devolve `false`.
  - Trocar de `id` com a primeira carga em andamento: a resposta velha é descartada.
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/hooks`. Esperado: FAIL, hook inexistente.
- [ ] **Step 3: Implementar.** Avisos com `toast.error`, 8000 ms. O estado mais recente fica numa `ref` para as funções serem estáveis. Os números saem de `contarItens`, sem chamar `/estatisticas`.
- [ ] **Step 4: Rodar e ver passar.**
- [ ] **Step 5: Commit** — `feat: gravação da conferência com volta em caso de falha`

### Task 3: Confirmação e item da lista

**Files:**
- Create: `src/components/ConfirmDialog.tsx`, `src/components/inventarios/ItemDaConferencia.tsx`
- Modify: `src/test/padroes.test.ts` (`MIGRADOS` ganha os dois e `components/SeloDeStatus.tsx`)
- Test: `src/components/ConfirmDialog.test.tsx`, `src/components/inventarios/ItemDaConferencia.test.tsx`

**Interfaces:**
- Consumes: `SeloDeStatus`, `STATUS`, `mostrarIdDoBem` (Tarefa 1); `Modal`, `ModalFooter`, `Button`, `Textarea` do kit.
- Produces:
  - `ConfirmDialog({ aberto, titulo, children, rotuloConfirmar, rotuloCancelar = 'Cancelar', perigo = false, ocupado = false, aoConfirmar, aoFechar })`
  - `ItemDaConferencia` (com `memo`): `{ item: ItemInventario; podeEditar: boolean; gravando: boolean; rascunho: string | undefined; aoMarcar(item: ItemInventario, situacao: SituacaoItem): void; aoRascunhar(itemId: number, texto: string | undefined): void; aoSalvarObservacao(item: ItemInventario, texto: string): void }`. `rascunho` definido = observação aberta.

- [ ] **Step 1: Escrever os testes que falham**
  - `ConfirmDialog`: confirmar e cancelar chamam o que devem; `ocupado` mostra carregando, desabilita os dois botões e faz Escape e o X não fecharem.
  - Item: mostra `#0012`, nome, `SN X12`, selo, data em pt-BR e observação; sem série, não escreve "SN".
  - Os quatro botões têm `min-h-11` e `aria-pressed` só no da situação atual; "Pendente" não é botão.
  - `podeEditar={false}`: nenhum botão, mas a observação aparece.
  - `gravando`: os quatro desabilitados.
  - "+ Observação" vira "Editar observação" quando já existe uma; Salvar manda o texto e Cancelar chama `aoRascunhar(id, undefined)`.
  - Redesenhar o pai com as mesmas props não redesenha o item (contador num `get nome()` do bem de teste).
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/components/ConfirmDialog.test.tsx src/components/inventarios`.
- [ ] **Step 3: Implementar.** Botões em grade `grid-cols-2 sm:grid-cols-4`, dentro de um `role="group"` com o nome do bem. O selecionado usa o fundo e o texto da variante do `STATUS`; os outros, o secundário do kit. Nome e série com `break-words`.
- [ ] **Step 4: Rodar e ver passar**, inclusive `src/test`.
- [ ] **Step 5: Commit** — `feat: janela de confirmação e item da conferência`

### Task 4: A tela

**Files:**
- Modify: `src/pages/InventarioConferencia.tsx` (reescrita), `src/router.tsx`, `src/router.test.tsx`, `src/components/layout/AppLayout.tsx`, `src/components/layout/casca.test.tsx`, `src/test/padroes.test.ts`
- Test: `src/pages/InventarioConferencia.test.tsx`

**Interfaces:**
- Consumes: tudo das Tarefas 1 a 3; `useAuth`.
- Produces: a rota sai de `TelaAntiga`, com o hook reiniciado por `id`.

- [ ] **Step 1: Escrever os testes que falham** (tela montada com `MemoryRouter`, `AuthContext` e `controlapi` simulados; `ler(texto)` digita e manda Enter)
  - **Leitor:** `ler('0012')` deixa só o bem 12. Marcar "Encontrado" grava, limpa a busca e devolve o foco ao campo, **sem esperar** a API.
  - **Divergência no leitor:** o bem continua na tela, com a observação aberta e um botão "Próximo". Salvar a observação avança; "Próximo" avança sem salvar.
  - **Falha ao salvar a observação no leitor:** não avança, e o texto continua no campo.
  - **Fora da sessão:** `ler('0999')` mostra "O bem 999 não está neste inventário.", inclusive quando `999` faz parte da série de outro item, que continua listado abaixo. Mudar o texto tira o aviso.
  - **Texto com Enter:** `ler('note')` só busca, sem aviso nem modo leitor.
  - **Sem leitor:** marcar um item da lista não limpa a busca nem move o foco.
  - **Filtro:** com "Pendente" ativo, o recém-marcado continua visível; trocar o filtro o tira.
  - **Falha depois de avançar:** aviso fixo no topo com `#0012 Mesa`, que sai quando o bem é gravado.
  - **Rascunho:** abrir a observação, digitar, buscar outra coisa e limpar a busca: o texto continua lá.
  - **Finalizar:** a janela diz "2 itens ainda estão pendentes." (e "1 item ainda está pendente."), avisa se há observação não salva, envia a observação final e vai para `/inventarios`. Falha mantém a janela aberta. O botão fica desabilitado enquanto algo grava.
  - **Cancelar inventário:** só chama a API depois de confirmar em "Cancelar inventário"; "Voltar" não chama.
  - **Permissão:** Gestor e Usuário não veem situação, Finalizar nem Cancelar; Gerente vê. Sessão concluída: ninguém vê, e o selo "Concluído" aparece.
  - **Vazio e erro:** "Nenhum item com esta busca ou situação." com botão "Limpar"; sessão sem itens: "Este inventário não tem itens."; erro de carga com "Voltar para Inventários".
  - `router.test.tsx`: `/inventarios/1/conferencia` está em `main`, **fora** de `data-tela-antiga`.
  - `casca.test.tsx`: trocar de rota zera o `scrollTop` do `<main>`; mudar só a busca do endereço, não.
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/pages/InventarioConferencia.test.tsx src/router.test.tsx src/components/layout`.
- [ ] **Step 3: Implementar.**

  ```
  ← Inventários
  Inventário do Administrativo  (selo, se fechado)   [Cancelar inventário] [Finalizar]
  48 itens · 31 com resposta   ▓▓▓▓▓▓▓░░░
  Encontrados 20 · Não encontrados 3 · Divergências 2 · Conferidos 6 · Pendentes 17
  [ Ler etiqueta ou buscar por ID, nome ou série ]  [Situação ▾]
  Itens (48)
  ```

  Barra com `role="progressbar"` e `aria-valuenow`. Aviso de fora da sessão e lista de falhas com o `Alert` do kit. Campo com `enterKeyHint="search"` e `autoComplete="off"`; situação com `SelectMenu`. Título da aba: `<título> | ControlHS`, pelo `Helmet`. Zerar a rolagem em `AppLayout`, num efeito que depende só de `pathname`. `MIGRADOS` ganha a página.
- [ ] **Step 4: Verificação padrão.**
- [ ] **Step 5: Commit** — `feat: conferência de inventário com leitor de etiqueta e situação num toque`

### Task 5: Conferência no navegador, documentação e revisão

**Files:**
- Modify: `CLAUDE.md` (a API simulada agora aceita as escritas da conferência, em memória)

- [ ] **Step 1: Conferir com `npm run dev:simulado` e Playwright**, em 1366x768 e 390x844, claro e escuro:
  - Leitura por teclado (`0001` + Enter), marcar os quatro estados, Divergência com observação, observação `falha`.
  - Botões com altura medida ≥ 44px; `scrollWidth` da página igual à largura a 390px; nome sem espaços de 80 letras não estoura.
  - Finalizar e cancelar pelas janelas; sessão concluída só para consulta; entrada como `gestor`.
  - Cada linha da tabela "O que a tela faz hoje".
  - 400 itens gerados na página de teste: digitar na busca responde em menos de 100 ms por tecla.
  - Lista de Inventários e as outras telas antigas abrem como antes. Console sem erro novo.
- [ ] **Step 2: Corrigir o que aparecer**, com teste quando der para testar em jsdom.
- [ ] **Step 3: Documentar e commitar** — `docs: conferência na API simulada`
- [ ] **Step 4: Revisão independente** da etapa inteira, um passe de correção, verificação padrão e push.
- [ ] **Step 5: Publicar só com o OK do Erick.** Antes, anotar o commit no ar. Depois, conferir em produção **só com leitura**: abrir a sessão existente, buscar por ID com zeros, sem marcar nada.
