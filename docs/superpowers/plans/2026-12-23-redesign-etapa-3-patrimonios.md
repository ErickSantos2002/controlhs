# Redesign, etapa 3: dados compartilhados e Patrimônios — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refazer a lista de Patrimônios e criar a página do bem (`/patrimonios/:id`) no design system, com um só conjunto de dados para Patrimônios, Transferências e Baixas.

**Architecture:** Um hook `useCarga` cuida de carregar com token, trocar de usuário e atualizar sem piscar; os três contexts passam a usá-lo, e Transferências e Baixas leem bens, categorias, setores e usuários do `PatrimoniosContext`. As regras (filtro, ordenação, histórico, datas) são funções puras em `lib/`. Os filtros de Patrimônios moram no endereço da página, então voltar do bem devolve a lista como estava.

**Tech Stack:** React 19, TypeScript, Tailwind 3.4, react-router-dom 6, react-hot-toast, lucide-react, xlsx, jsbarcode, vitest + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-23-redesign-design-system-design.md` (seções 5.2, 5.3 no que toca Patrimônios, 5.4, 5.6, 7 e 9).

## Global Constraints

- Nenhuma mudança em `backend/`, banco ou contrato da API. Nenhuma dependência nova. Se algo parecer exigir mudança na API, parar e perguntar.
- Código, comentários, interface e commits em português do Brasil. Sem emoji na interface.
- Em arquivo migrado: nenhum hexadecimal, `dark:`, cor crua do Tailwind, `white` ou `black`; texto de no mínimo 12px; nada animando em laço além do carregando; nenhum `window.confirm`, `window.prompt` ou `alert`. Exceção: o canvas da etiqueta.
- Nenhum provider chama a API sem token.
- Permissões como hoje: criar, Administrador e Gestor; editar, Administrador, Gestor e Gerente; excluir, Administrador; etiqueta e anexos, todos.
- A 390px a página não rola de lado; só a tabela, na própria moldura.
- `src/design-system/**` e o kit em `src/components/ui/**` não se editam.
- **Nunca abrir `npm run dev`** (API de produção). Usar `npm run dev:simulado`.
- Repositório público: dados de teste inventados. `git add` por caminho, nunca `-A`.
- Commit na `main`, terminando com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Push no fim da etapa, depois da revisão. Publicar só com o OK do Erick.
- Comandos rodam de dentro de `frontend/`. "Verificação padrão" = `npx tsc --noEmit -p .`, `npm test` e `npm run build`, em paralelo, sem erro (hoje são 186 testes).

## O que a tela faz hoje (conferir item a item no fim)

| Hoje | Na tela nova |
|---|---|
| Título e descrição; Atualizar, Exportar e Novo Patrimônio | Mantém; só "Novo patrimônio" é primário |
| Números: total, valor total, depreciação total, do que está filtrado | Mantém, numa faixa baixa |
| Busca por nome, descrição e série | Mantém e ganha ID exato |
| Filtros: categoria, setor, status, responsável (travado para o usuário comum) | Mantém; responsável vai para "Mais filtros" |
| — | Período de aquisição e filtros personalizados, vindos do Dashboard |
| Limpar filtros | Mantém, volta ao padrão do perfil, só aparece com filtro ativo |
| Colunas: ID, nome com série, categoria, responsável, setor, aquisição, valor atual, depreciação, status, ações | Mantém |
| Ordenar por ID, nome, aquisição e valor atual | Mantém |
| Páginas de 10, "Mostrando x a y de n" | Mantém |
| Exportar para Excel tudo o que está filtrado, 11 colunas | Mantém colunas, aba e nome do arquivo |
| Ações da linha: visualizar, etiqueta, editar, excluir | Visualizar vira o clique na linha e o link no nome; as outras ficam |
| Etiqueta em PNG com logo, código de barras e ID | Mantém, idêntica |
| Janela de criar e editar: campos, obrigatórios, validações, erro da API no topo | Mantém |
| Usuário comum: responsável travado nele na janela | Mantém |
| Janela de detalhes: básico, financeiro com % depreciada, localização, datas | Aba Dados da página do bem |
| Anexos: enviar (arrastar ou escolher), tipo, descrição, baixar, excluir com confirmação | Aba Anexos |
| Vazio, erro com "Tentar novamente", carregando | Mantém |

## Defeitos de hoje que esta etapa corrige

1. **Transferências e Baixas não acham o bem.** A API devolve o ID do bem como texto (`"0001"`) na lista de bens e como número (`1`) nas movimentações. As telas comparam os dois e nunca batem: o nome aparece "N/A", a busca por nome não acha, o seletor de bem não fica marcado e a origem da transferência não é preenchida. Corrigido na entrada (`controlapi.ts`), o que conserta também o PDF de Inventários.
2. **Data de aquisição aparece um dia antes**, na lista e no Excel, por causa do fuso.
3. **Filtro padrão do perfil não vale logo depois do login**, porque é calculado antes de a pessoa entrar.
4. **Valor atual zero é recusado**, embora a mensagem diga "maior ou igual a zero".
5. **Falha ao excluir um bem não é dita** na tela.

## Decisões tomadas neste plano

O que o desenho não dizia e foi preenchido aqui, para o Erick corrigir se quiser:

1. **Filtros, ordem e página ficam no endereço.** Voltar do bem devolve a lista como estava; entrar pelo menu começa no padrão do perfil. A etapa 5 usa isso para os links de pendência.
2. **Entrar na tela atualiza os dados por trás**, sem trocar a tela pelo carregando. Hoje cada entrada recarrega tudo; com o dado compartilhado, sem isso apareceria coisa velha.
3. **Falha ao gravar vira aviso** e não troca mais a tela inteira por uma mensagem de erro.
4. **Excluir avisa o que vai junto:** anexos, baixas e itens de inventário do bem. Bem com transferência a API não deixa excluir; a janela avisa antes e, se for recusado, a tela diz o motivo.
5. **O detalhe aberto pelo histórico é só consulta.** Aprovar e efetivar continuam nas telas próprias até a etapa 4.
6. **Bem sem data ou sem valor** não entra em "acima de 5 anos", "totalmente depreciados" nem "alto valor residual". No Dashboard entraria por engano.
7. **Aprovar baixa deixa de regravar o bem.** A API já o marca como baixado; a segunda gravação só duplicava o registro no log.
8. **O ID aparece como `#0123`** na tela, igual à conferência. No Excel e na etiqueta segue `0123`.

## Review Focus

1. Etiqueta já colada no bem: o código impresso agora tem de ser idêntico ao de antes (`0001`, não `1`). (Tarefa 3)
2. Alguém altera um bem em outro computador: entrar na lista ou no bem mostra o valor novo, sem piscar. (Tarefa 2)
3. A pessoa sai com uma carga em andamento e outra entra: a resposta atrasada não aparece para a segunda. (Tarefa 2)
4. Link de bem que não existe, foi excluído ou está errado (`/patrimonios/abc`): mensagem e caminho de volta, sem carregar para sempre. (Tarefa 5)
5. Filtrar estando na página 5: a lista não fica vazia por estar numa página que deixou de existir. (Tarefa 6)

## Arquivos

| Arquivo (em `frontend/`) | Papel |
|---|---|
| `src/services/controlapi.ts` | ID do bem vira número na entrada; `getPatrimonio` |
| `src/lib/datas.ts` | Data pura e data com hora em pt-BR |
| `src/lib/patrimonios.ts` | Filtro padrão, endereço ↔ filtros, recorte, ordem, totais |
| `src/lib/historicoDoBem.ts` | Junta transferências e baixas de um bem |
| `src/lib/etiqueta.ts` | Desenha e baixa a etiqueta |
| `src/hooks/useCarga.ts` | Carga com token, troca de usuário, atualização por trás |
| `src/context/{Patrimonios,Transferencias,Baixas,Anexos}Context.tsx`, `src/main.tsx` | Um provider por domínio |
| `src/components/BarraDeFiltros.tsx` | Cabeçalho de lista, reaproveitado nas etapas 4 a 6 |
| `src/components/patrimonios/ExcluirPatrimonio.tsx` | Janela de exclusão, da lista e da página |
| `src/components/patrimonios/HistoricoDoBem.tsx` | Aba Histórico |
| `src/components/PatrimonioModal.tsx`, `Anexo{Upload,sList,sSection}.tsx` | Passam para o kit |
| `src/pages/PatrimonioPagina.tsx`, `src/pages/Patrimonios.tsx` | As duas telas |
| `simulado/servidor.ts` | Grava bens e anexos em memória |

Sai: `src/components/PatrimonioDetalhes.tsx`.

---

### Task 1: ID numérico e regras puras

**Files:**
- Create: `src/lib/datas.ts`, `src/lib/patrimonios.ts`, `src/lib/historicoDoBem.ts`
- Modify: `src/services/controlapi.ts`, `src/types/patrimonios.types.ts`, `src/types/transferencias.types.ts`, `src/components/SeloDeStatus.tsx`
- Test: `src/services/controlapi.test.ts`, `src/lib/datas.test.ts`, `src/lib/patrimonios.test.ts`, `src/lib/historicoDoBem.test.ts`, `src/components/SeloDeStatus.test.tsx`

**Interfaces:**
- Produces:
  - `controlapi`: `listPatrimonios`, `createPatrimonio`, `updatePatrimonio` e a nova `getPatrimonio(id: number): Promise<Patrimonio>` devolvem `id: number`
  - `datas`: `dataPura(d?: string | null): string` (AAAA-MM-DD sem fuso), `dataEHora(d?: string | null): string`; vazio vira `'—'`
  - `patrimonios`: `type FiltroEspecial = 'nenhum' | 'antigos' | 'depreciados' | 'em_alta'`; `interface FiltrosDeBens { busca; categoria; setor; status; responsavel; de; ate: string; especial: FiltroEspecial }` (sem recorte: `'todos'`; textos e datas: `''`); `interface Pessoa { id: number; role: string; setorId: string }`; `filtrosPadrao(p: Pessoa): FiltrosDeBens`; `lerFiltros(q: URLSearchParams, p: Pessoa): FiltrosDeBens`; `escreverFiltros(f: FiltrosDeBens, p: Pessoa): URLSearchParams`; `recortarBens(bens: Patrimonio[], f: FiltrosDeBens, hoje?: Date): Patrimonio[]`; `ordenarBens(bens, campo: 'id' | 'nome' | 'data_aquisicao' | 'valor_atual', direcao: 'asc' | 'desc'): Patrimonio[]`; `totalizar(bens): { total; valor; depreciacao: number }`; `codigoDoBem(id: number): string` (`0123`)
  - `transferencias.types`: `calcularStatusTransferencia(t: Transferencia): TransferenciaStatus`, com a regra que hoje está dentro do context
  - `historicoDoBem`: `type Movimento = { tipo: 'transferencia'; quando: string; dado: Transferencia } | { tipo: 'baixa'; quando: string; dado: Baixa }`; `montarHistorico(bemId: number, t: Transferencia[], b: Baixa[]): Movimento[]`
  - `STATUS` ganha `patrimonio` (Ativo success, Em manutenção warning, Baixado muted), `transferencia` (Pendente warning, Aprovada info, Concluída success, Rejeitada danger) e `baixa` (Pendente warning, Aprovada success, Rejeitada danger)

- [ ] **Step 1: Escrever os testes que falham**

```ts
// controlapi: adaptador do axios trocado por um que devolve { id: '0007', nome: 'x' }
expect((await listPatrimonios())[0].id).toBe(7);
expect((await getPatrimonio(7)).id).toBe(7);

// datas (o teste começa com process.env.TZ = 'America/Sao_Paulo')
expect(dataPura('2024-03-01')).toBe('01/03/2024');
expect(dataPura(null)).toBe('—');

// filtros
const adm = { id: 1, role: 'Administrador', setorId: '2' };
const gestor = { id: 3, role: 'Gestor', setorId: '2' };
const comum = { id: 4, role: 'Usuário', setorId: '2' };
expect(filtrosPadrao(adm).setor).toBe('todos');
expect(filtrosPadrao(gestor).setor).toBe('2');
expect(filtrosPadrao({ ...gestor, setorId: '' }).setor).toBe('todos');
expect(filtrosPadrao(comum).responsavel).toBe('4');
expect(escreverFiltros(filtrosPadrao(gestor), gestor).toString()).toBe('');
expect(lerFiltros(new URLSearchParams('setor=todos'), gestor).setor).toBe('todos');
expect(lerFiltros(new URLSearchParams('responsavel=1'), comum).responsavel).toBe('4'); // travado
expect(lerFiltros(new URLSearchParams('setor=abc&especial=x'), adm)).toEqual(filtrosPadrao(adm));
```

Mais: ida e volta `lerFiltros(escreverFiltros(f))` com todos os campos preenchidos; `recortarBens` por cada campo, com busca `0012` e `#0012` achando o ID 12, busca `12` achando ID 12 e série `SN-12`, período incluindo as duas pontas, `antigos` com aquisição há 5 anos exatos dentro e 5 anos menos um dia fora, `depreciados` com 10% dentro e 11% fora, `em_alta` com 70% dentro e 69% fora, e bem sem data ou valor fora dos três; `ordenarBens` nos quatro campos e sem mexer na lista recebida; `montarHistorico` só com o bem pedido, mais recente primeiro, usando `criado_em` e, na falta, `data_baixa` ou `data_transferencia`; `calcularStatusTransferencia` nas quatro situações; os três domínios novos do selo.

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/lib src/services src/components/SeloDeStatus.test.tsx`. Esperado: FAIL por módulo ou função inexistente.
- [ ] **Step 3: Implementar** as assinaturas acima. O context de Transferências passa a usar `calcularStatusTransferencia`. Onde o ID do bem é mostrado ou impresso na tela antiga, usar `codigoDoBem`.
- [ ] **Step 4: Rodar e ver passar**, e a verificação padrão.
- [ ] **Step 5: Commit** — `fix: ID do bem vira número na entrada; regras de Patrimônios em funções puras`

### Task 2: Um provider por domínio

**Files:**
- Create: `src/hooks/useCarga.ts`
- Modify: `src/context/PatrimoniosContext.tsx`, `src/context/TransferenciasContext.tsx`, `src/context/BaixasContext.tsx`, `src/main.tsx`, `src/pages/{Patrimonios,Transferencias,Baixas}.tsx`, `src/components/{BaixaModal,TransferenciaModal}.tsx`
- Test: `src/hooks/useCarga.test.tsx`, `src/context/dadosCompartilhados.test.tsx`

**Interfaces:**
- Produces:
  - `useCarga<T>(buscar: () => Promise<T>, vazio: T): { dados: T; aplicar(fn: (d: T) => T): void; carregando: boolean; atualizando: boolean; erro: string | null; atualizar(): Promise<void>; recarregar(): Promise<void> }`. `carregando` e `erro` só valem sem dado na tela. `atualizar` aproveita a carga em andamento; `recarregar` começa outra e descarta a anterior. `aplicar` com carga em andamento também a descarta e recomeça.
  - Os três contexts mantêm os nomes atuais e ganham `atualizando: boolean` e `atualizar(): Promise<void>`; Transferências e Baixas ganham `restaurarFiltros(): void`
  - `usePatrimonios().createPatrimonio` e `updatePatrimonio` passam a devolver `Promise<Patrimonio>`

- [ ] **Step 1: Escrever os testes que falham**
  - `useCarga`: "sem token não busca"; "ao ganhar token, busca uma vez"; "trocar de token esvazia e busca de novo"; "sair esvazia"; "resposta de antes da troca é descartada"; "atualizar com dado não liga `carregando`"; "duas chamadas a `atualizar` fazem uma busca"; "falha com dado na tela preserva o dado e deixa `erro` nulo"; "gravação durante a carga não é desfeita pela resposta velha".
  - `dadosCompartilhados` (API trocada por mocks, os três providers juntos): "uma carga pede cada lista uma vez" (`listPatrimonios`, `listCategorias`, `listSetores`, `listUsuarios`, `listTransferencias`, `listBaixas` com 1 chamada cada); "nenhuma chamada sem token"; "entrar como gestor depois de montado aplica o setor dele em Transferências"; "sair e entrar como administrador não herda o filtro do gestor nem os dados"; "efetivar transferência muda o setor do bem em `usePatrimonios`"; "aprovar baixa mostra o bem como baixado e não chama `updatePatrimonio`"; "falha ao gravar lança e deixa `error` nulo".
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/hooks src/context`. Esperado: FAIL por módulo inexistente.
- [ ] **Step 3: Implementar.** `useCarga` lê o token do `AuthContext` e numera as cargas para descartar as atrasadas. Transferências e Baixas tiram bens, categorias, setores e usuários de `usePatrimonios()`; `loading`, `error` e `refreshData` delas somam os dois lados. Filtro padrão recalculado quando `user.id` ou `user.role` muda. Ordem em `ProvedoresDeDados`: Patrimônios → Transferências → Baixas → os demais. Os três `<…Provider>` dentro das páginas saem; cada página chama `atualizar()` e, nas duas antigas, `restaurarFiltros()` ao montar (`useLayoutEffect`). O botão Atualizar delas gira com `loading || atualizando`.
- [ ] **Step 4: Não calar falhas.** Os erros de gravação só apareciam porque trocavam a tela inteira. Pôr `toast.error` com o `detail` da API nos `catch` de `Baixas.tsx` (aprovar, rejeitar), `Transferencias.tsx` (efetivar, excluir), `BaixaModal.tsx` e `TransferenciaModal.tsx` (criar).
- [ ] **Step 5: Rodar e ver passar**, a verificação padrão, e os testes de `AuthCallback` sem mudança de asserção.
- [ ] **Step 6: Commit** — `feat: um provider só para bens, transferências e baixas, com carga por token`

### Task 3: Janela do bem, etiqueta e exclusão

**Files:**
- Create: `src/lib/etiqueta.ts`, `src/components/patrimonios/ExcluirPatrimonio.tsx`
- Modify: `src/components/PatrimonioModal.tsx`, `simulado/servidor.ts`, `src/test/padroes.test.ts` (`MIGRADOS`: `components/PatrimonioModal.tsx`, `components/patrimonios/ExcluirPatrimonio.tsx`)
- Test: `src/lib/etiqueta.test.ts`, `src/components/PatrimonioModal.test.tsx`, `src/components/patrimonios/ExcluirPatrimonio.test.tsx`, `simulado/servidor.test.ts`

**Interfaces:**
- Consumes: `codigoDoBem`, `usePatrimonios`, `useTransferencias`, `useBaixas`, `ConfirmDialog`
- Produces:
  - `baixarEtiqueta(bem: Patrimonio): Promise<void>` (rejeita com `Error` de mensagem pronta para mostrar); `dadosDaEtiqueta(bem): { codigo; texto; arquivo: string }`
  - `PatrimonioModal({ aberto, bem, aoFechar, aoSalvar }: { aberto: boolean; bem: Patrimonio | null; aoFechar(): void; aoSalvar(b: Patrimonio): void })`; `bem` nulo cria
  - `ExcluirPatrimonio({ bem, aoFechar, aoExcluir }: { bem: Patrimonio | null; aoFechar(): void; aoExcluir(): void })`
  - API simulada: `POST`, `PUT` e `DELETE` de `/patrimonios/` em memória, com ID de quatro dígitos; nome `falha` responde 500; excluir bem com transferência responde 500, como a API de verdade

- [ ] **Step 1: Escrever os testes que falham**
  - Etiqueta: `dadosDaEtiqueta({ id: 1, nome: 'Mesa L/2' })` → `{ codigo: '0001', texto: 'ID: 0001', arquivo: 'adesivo_patrimonio_0001_Mesa_L_2.png' }`.
  - Janela: obrigatórios vazios mostram erro em cada campo e não chamam a API; nome com 2 letras recusado; data de amanhã recusada; aquisição 0 recusada; **atual 0 aceito**; atual maior que aquisição recusado; usuário comum com responsável travado nele; erro da API aparece no topo, com o que foi digitado preservado; editar envia os campos preenchidos do bem; botão ocupado não grava duas vezes.
  - Exclusão: diz o nome e que anexos, baixas e itens de inventário vão junto; com transferência avisa que o sistema não deixa excluir; falha mantém a janela aberta com a mensagem e o bem na lista; sucesso chama `aoExcluir` e atualiza transferências e baixas.
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/lib/etiqueta.test.ts src/components simulado`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** A etiqueta muda de lugar, não de desenho: mesmo canvas 500x150, logo, CODE128 e medidas. Janela com `Modal`, `Input`, `Textarea` e `Selector variant="form"`; títulos "Novo patrimônio" e "Editar patrimônio"; botões "Cancelar" e "Cadastrar" ou "Salvar". Textos da exclusão:
  - Título: `Excluir patrimônio`. Corpo: `Excluir "<nome>" (#0001)? Os anexos, as baixas e os itens de inventário deste bem são apagados junto. Não dá para desfazer.`
  - Com transferência: `Este bem tem <n> transferência(s) registrada(s), e o sistema não permite excluir bens com transferência. Para tirá-lo de uso, registre uma baixa.`
  - Falha: o `detail` da API ou `Não foi possível excluir o bem.`
- [ ] **Step 4: Ligar na tela antiga** (`Patrimonios.tsx`) para nada ficar duplicado. Verificação padrão.
- [ ] **Step 5: Commit** — `feat: janela, etiqueta e exclusão de patrimônio no design system`

### Task 4: Anexos

**Files:**
- Modify: `src/context/AnexosContext.tsx`, `src/components/AnexosSection.tsx`, `src/components/AnexoUpload.tsx`, `src/components/AnexosList.tsx`, `simulado/servidor.ts`, `src/test/padroes.test.ts` (os três componentes)
- Test: `src/components/anexos.test.tsx`, `simulado/servidor.test.ts`

**Interfaces:**
- Produces: `AnexosSection({ patrimonioId?, baixaId? })`, a mesma de hoje sem `showUploadByDefault` (ninguém usa); API simulada grava `POST` e `DELETE` de `/anexos/` em memória e entrega um arquivo de exemplo em `/anexos/{id}/download`

- [ ] **Step 1: Escrever os testes que falham:** "lista só os anexos do bem"; "falha ao listar mostra erro com Tentar novamente, não 'Nenhum anexo'"; "resposta atrasada de outro bem não substitui a lista"; "enviar manda arquivo, tipo, descrição e bem"; "falha no envio mostra a mensagem da API e mantém o arquivo escolhido"; "arquivo acima de 10 MB é recusado antes de enviar"; "excluir pede confirmação"; "falha ao baixar avisa".
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/components/anexos.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** com `FileUpload` (`maxFiles={1}`), `Selector variant="form"`, `Textarea`, `Badge` e `ConfirmDialog`. O recolher da seção sai: a aba faz esse papel. No erro de envio, o `detail` da API vem antes do `err.message`. Conferir que a seção segue legível dentro de `BaixaDetalhes`, que ainda é tela antiga.
- [ ] **Step 4: Rodar e ver passar**, e a verificação padrão.
- [ ] **Step 5: Commit** — `feat: anexos no design system, com falha de carga visível`

### Task 5: Página do bem

**Files:**
- Create: `src/pages/PatrimonioPagina.tsx`, `src/components/patrimonios/HistoricoDoBem.tsx`
- Modify: `src/router.tsx`, `src/router.test.tsx`, `src/test/padroes.test.ts`
- Test: `src/pages/PatrimonioPagina.test.tsx`, `src/components/patrimonios/HistoricoDoBem.test.tsx`

**Interfaces:**
- Consumes: `getPatrimonio`, `montarHistorico`, `calcularStatusTransferencia`, `calcularStatusBaixa`, `PatrimonioModal`, `ExcluirPatrimonio`, `baixarEtiqueta`, `AnexosSection`, `TransferenciaDetalhes`, `BaixaDetalhes`
- Produces: rota `/patrimonios/:id`; estado de navegação `{ lista?: string }` com o endereço da lista de onde se veio; `HistoricoDoBem({ bemId }: { bemId: number })`

```
← Patrimônios
Notebook 14 polegadas   #0123  [Ativo]        [Etiqueta] [Excluir] [Editar]
[Dados] [Anexos] [Histórico]
┌ Básico ──────────────┐ ┌ Financeiro ───────────┐
└ Localização ─────────┘ └ Datas ────────────────┘
```

- [ ] **Step 1: Escrever os testes que falham:** "abre por link, sem passar pela lista"; "mostra bem de outro setor para o gestor"; "404 e `/patrimonios/abc` mostram 'Patrimônio não encontrado' com volta para a lista, e `abc` não chama a API"; "falha de rede mostra erro com Tentar novamente, não 'não encontrado'"; "trocar de `/patrimonios/1` para `/patrimonios/2` não mostra o bem 1"; ações por perfil (Administrador as três; Gestor e Gerente sem Excluir; Usuário só Etiqueta); "editar atualiza a página sem recarregar"; "excluir volta para a lista com aviso"; "voltar usa o endereço da lista recebido"; histórico na ordem, com de/para, pessoas, motivo e motivo da rejeição; "histórico vazio diz que o bem não tem movimentações"; "falha ao carregar movimentações não diz que está vazio"; "clicar abre o detalhe sem botões de aprovar, rejeitar ou efetivar"; "baixa mostra quem decidiu e não fala em solicitante".
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/pages/PatrimonioPagina.test.tsx src/components/patrimonios`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** O bem do context aparece na hora, se houver, enquanto `getPatrimonio` confirma. Aba ativa em `?aba=dados|anexos|historico` (`replace`), para o link levar a ela. Detalhes abertos sem `onAprovar`, `onRejeitar` e `onEfetivar`. Percentual depreciado com 1 casa, `—` quando a aquisição for zero ou vazia. Título da aba do navegador: nome do bem.
- [ ] **Step 4: Rotas:** `/patrimonios/:id` direto, fora de `TelaAntiga`; teste da rota junto do da conferência; os dois arquivos novos em `MIGRADOS`.
- [ ] **Step 5: Rodar e ver passar**, e a verificação padrão.
- [ ] **Step 6: Commit** — `feat: página do patrimônio com dados, anexos e histórico`

### Task 6: Lista de Patrimônios

**Files:**
- Create: `src/components/BarraDeFiltros.tsx`
- Modify: `src/pages/Patrimonios.tsx` (reescrita), `src/context/PatrimoniosContext.tsx` e `src/types/patrimonios.types.ts` (saem filtros, ordenação, `patrimoniosFiltrados`, `STATUS_COLORS`), `src/router.tsx`, `src/router.test.tsx`, `src/test/padroes.test.ts`
- Delete: `src/components/PatrimonioDetalhes.tsx`
- Test: `src/components/BarraDeFiltros.test.tsx`, `src/pages/Patrimonios.test.tsx`

**Interfaces:**
- Consumes: tudo de `lib/patrimonios.ts`, `PatrimonioModal`, `ExcluirPatrimonio`, `baixarEtiqueta`, `usePatrimonios`
- Produces: `BarraDeFiltros({ titulo, descricao, busca, aoBuscar, rotuloDaBusca, filtros, maisFiltros?, ativosEmMais, podeLimpar, aoLimpar, acoes }: { titulo: string; descricao?: string; busca: string; aoBuscar(t: string): void; rotuloDaBusca: string; filtros: ReactNode; maisFiltros?: ReactNode; ativosEmMais: number; podeLimpar: boolean; aoLimpar(): void; acoes: ReactNode })`

- [ ] **Step 1: Escrever os testes que falham**
  - Barra: "a busca avisa 300 ms depois da última tecla"; "limpar por fora esvazia o campo"; "Mais filtros mostra a contagem e abre pelo teclado"; "Limpar só com filtro".
  - Lista: colunas e linhas; "o nome é um link para `/patrimonios/1`"; "clicar na linha abre o bem; clicar em Editar não"; "Enter num botão da linha não abre o bem"; filtros lidos do endereço e escritos nele (`replace`); "gestor começa no setor dele e Limpar volta a ele"; "usuário comum vê o responsável travado"; "filtrar na página 5 volta à primeira, e `pagina=99` mostra a última"; "voltar do bem devolve filtro, ordem e página"; ordenar alterna e fica no endereço; números seguem o filtro; exportar leva todos os filtrados, com as 11 colunas e a data certa; botões por perfil; vazio com filtro oferece Limpar, vazio sem filtro não; erro com Tentar novamente; falha ao atualizar por trás mantém a lista e avisa.
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/components/BarraDeFiltros.test.tsx src/pages/Patrimonios.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Endereço: `busca`, `categoria`, `setor`, `status`, `responsavel`, `de`, `ate`, `especial`, `ordem` (`nome` ou `-nome`), `pagina`; só entra o que difere do padrão. Categoria, setor e responsável com `Selector variant="filter"`; status e personalizados com `SelectMenu`, estes com os rótulos do Dashboard ("Bens acima de 5 anos", "Totalmente depreciados", "Com alto valor residual"). A linha usa `onClick` sem `clickable`, porque o teclado entra pelo link do nome; as ações ficam numa célula que segura o clique. O link leva `state={{ lista: <endereço atual> }}`.
- [ ] **Step 4: Rotas:** `/patrimonios` sai de `antiga(...)`, com o teste ajustado; `pages/Patrimonios.tsx` e `components/BarraDeFiltros.tsx` entram em `MIGRADOS`.
- [ ] **Step 5: Rodar e ver passar**, e a verificação padrão.
- [ ] **Step 6: Commit** — `feat: lista de patrimônios no design system, com filtros no endereço`

### Task 7: Conferência, documentação e revisão

**Files:**
- Modify: `CLAUDE.md` (raiz: contexts, ordem dos providers, o que o simulado grava), `frontend/README.md` se citar algo que mudou

- [ ] **Step 1:** `npm run dev:simulado` e percorrer no navegador, em 1366px e 390px, claro e escuro, com os quatro usuários: a tabela "O que a tela faz hoje" item a item; criar, editar, excluir (com e sem transferência); anexar, baixar e excluir anexo; baixar uma etiqueta e compará-la com uma gerada antes desta etapa; sair como `gestor` e entrar como `admin` sem recarregar.
- [ ] **Step 2:** Transferências e Baixas antigas: o nome do bem aparece, criar deixa o bem selecionado, os detalhes abrem, a falha (501 do simulado) vira aviso.
- [ ] **Step 3:** Esperado: nenhum erro no console, nenhuma rolagem lateral da página, ações da tabela inteiras a 1366px, e na aba de rede cada lista pedida uma vez no login.
- [ ] **Step 4:** Atualizar os documentos e `docs: dados compartilhados e API simulada da etapa 3`.
- [ ] **Step 5:** Revisão independente da etapa inteira, um passe de correção, push. Publicar o front só com o OK do Erick; depois, conferência em produção só de leitura.
