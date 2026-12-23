# Redesign, etapa 7: Cadastros e Log de Auditoria — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refazer Cadastros (três abas e janelas) e Log de Auditoria no design system, com os cadastros num lugar só, e fechar na API duas falhas que essas telas revelaram.

**Architecture:** `CadastrosContext` e `LogsContext` deixam de existir. Categorias, setores e usuários já vivem em `PatrimoniosContext`; o gancho `useCadastros` grava na API e aplica o resultado lá, então todas as telas veem a mudança. O log só é lido por uma tela e busca página a página no servidor: a carga fica num gancho da própria tela. Regras sem React em `lib/cadastros.ts` e `lib/logs.ts`.

**Tech Stack:** React 19, TypeScript, Tailwind 3.4, react-router-dom 6, vitest + jsdom; FastAPI + pytest na Tarefa 1. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-23-redesign-design-system-design.md` (seções 5.6, 6, 7 e 9).

## Global Constraints

- `backend/` só muda na Tarefa 1, que **depende do OK expresso do Erick** (a spec previa só o front). Sem mudança de banco.
- Código, comentários, interface e commits em português do Brasil. Sem emoji na interface.
- Em arquivo migrado: nenhum hexadecimal, `dark:`, cor crua do Tailwind, `white` ou `black`; texto de no mínimo 12px; nenhum `window.confirm`, `window.prompt` ou `alert`.
- `src/design-system/**` e `src/components/ui/**` não se editam.
- A 390px a página não rola de lado: conferir `scrollWidth - clientWidth` do `main`.
- **Nunca abrir `npm run dev`** (API de produção). Usar `npm run dev:simulado`.
- Repositório público: dados de teste inventados, nenhum e-mail real. `git add` por caminho, nunca `-A`.
- Commit na `main`, terminando com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Push no fim, depois da revisão. Ordem de publicação: API, depois front.
- Comandos do front rodam de dentro de `frontend/`. "Verificação padrão" = `npx tsc -b --noEmit`, `npx vitest run` e `npm run build`, em paralelo, sem erro (hoje são 534 testes).

## O que as telas fazem hoje (conferir item a item no fim)

| Cadastros, hoje | Na tela nova |
|---|---|
| Abas Categorias, Setores e Usuários (esta só para Administrador) | Mantém, com o `Tabs` do kit; a aba fica no endereço |
| Categorias e Setores: busca por nome ou descrição | Mantém, sem ligar para acento |
| Usuários: busca por nome ou perfil | Mantém |
| Colunas: ID, nome, descrição, criado em | Mantém; ordena por ID, nome e criação |
| Colunas de usuário: ID, usuário, perfil, setor, criado em | Mantém |
| Total de linhas, sem paginação | Mantém |
| Atualizar; Nova categoria, Novo setor (Administrador e Gerente); Novo usuário (Administrador) | Mantém |
| Visualizar, com data de criação e de atualização | Clique no nome |
| Editar | Mantém |
| Excluir categoria e setor (Administrador e Gerente) | Mantém, só quando nada usa |
| Excluir usuário | **Sai:** nunca excluiu (defeito 1) |
| Redefinir senha (Administrador) | Mantém |
| Usuário: nome, e-mail, senha e confirmação, perfil, setor | Mantém |

| Log, hoje | Na tela nova |
|---|---|
| Só Administrador | Mantém |
| Busca por ação, entidade ou usuário | Mantém, no endereço |
| Colunas: ação, entidade, ID, usuário, data, detalhes | Mantém |
| Paginação de 10, no servidor | Mantém |
| Janela com os detalhes gravados | Mantém; mostra também ação, quem e quando |
| Atualizar | Mantém |

**Defeitos de hoje que esta etapa corrige:**

1. "Excluir usuário" só tira a linha da tela. A conta continua existindo e **entrando no sistema**; ao recarregar, volta.
2. Excluir setor ou categoria em uso não é recusado, embora a mensagem de erro prevista diga que seria: a API apaga e **todos os bens ligados ficam sem setor ou sem categoria**, sem volta. Hoje os 10 setores e as 4 categorias estão em uso.
3. O log inteiro é entregue pela API a qualquer pessoa com login, inclusive os registros de troca de e-mail, que deveriam ser só do Administrador. A tela esconde; a API não.
4. Qualquer pessoa com login pode gravar no log o que quiser, em nome de quem quiser (`POST /logs/`).
5. Baixas e transferências são anotadas duas vezes no log: pela API, com o autor, e pelo front, que aparece como "Sistema".
6. Escolher "Nenhum" no setor de um usuário não tira o setor.
7. Criar usuário com setor são duas gravações: se a segunda falha, a conta fica criada sem setor e a tela diz que não criou.
8. Nome de usuário repetido mostra uma frase em inglês ao criar e um erro sem explicação ao editar.
9. Setor ou categoria mudado aqui não aparece nas outras telas até recarregar.
10. O log é buscado no login de todo mundo, embora só o Administrador o veja.

## Decisões deste plano

- **Excluir em uso não é permitido.** A janela diz o que está ligado ("12 bens e 3 pessoas usam este setor.") e só oferece Fechar. Para setor contam bens, pessoas e transferências; para categoria, bens. Bem baixado conta.
- **O botão de excluir usuário sai.** Desativar uma conta de verdade pede mudança no banco e na API: fica como proposta para depois. Até lá, redefinir a senha **e** apagar o e-mail impede entrar de novo; quem já está dentro fica até o token vencer.
- **O front para de escrever no log.** A API já registra as cinco ações (criar, aprovar e rejeitar baixa; criar e excluir transferência). `lib/registro.ts` sai.
- **Nomes legíveis no log:** `alteracao_de_email` vira "Alteração de e-mail", `users` vira "Usuário". Texto desconhecido aparece como veio. Buscar pelo nome legível funciona.
- **Trocar de aba limpa busca e ordem,** que são de cada lista.
- **`TelaAntiga` sai agora,** por ficar sem uso. O resto da limpeza é da etapa 8.

## Review Focus

1. Trocar de página ou de busca depressa no log: resposta atrasada não substitui a mais nova.
2. A lista de e-mails não carrega ao editar um usuário: salvar não apaga o e-mail, e a janela diz isso.
3. Página do log que não existe mais (`?pagina=99`): vai para a última, não mostra "nenhum registro".
4. Nome só com espaços, repetido com outra caixa, ou de 100 letras sem espaço a 390px.
5. `?aba=usuarios` aberto por quem não é Administrador: cai em Categorias e não pede e-mails.

---

### Task 1: API recusa o que não devia aceitar (depende do OK do Erick)

**Files:**
- Modify: `backend/app/api/logs_auditoria.py`, `backend/app/api/setores.py`, `backend/app/api/categorias.py`
- Test: `backend/tests/test_logs_e_exclusoes.py`

**Interfaces:**
- Produces: `GET /logs/` e `GET /logs/{id}` → 403 fora de Administrador; `POST /logs/` deixa de existir (405); `DELETE /setores/{id}` e `DELETE /categorias/{id}` → 400 quando em uso, com `detail` `Não é possível excluir: há bens, pessoas ou transferências ligados a este setor.` e `Não é possível excluir: há bens ligados a esta categoria.`

- [ ] **Step 1: Escrever os testes que falham:** `GET /logs/` e `GET /logs/1` por perfil (Administrador 200 e 404; os outros três 403); `POST /logs/` → 405; excluir setor com bem, com usuário e com transferência (origem ou destino) → 400, e o vínculo continua no banco; setor sem uso → 204; o mesmo para categoria com e sem bem; dois registros no mesmo instante saem pelo maior ID primeiro.
- [ ] **Step 2: Rodar e ver falhar** — `cd backend && .venv/Scripts/python -m pytest tests/test_logs_e_exclusoes.py`.
- [ ] **Step 3: Implementar.** Perfil com `exigir_perfil("Administrador")` nas duas leituras; ordem `criado_em desc, id desc`.
- [ ] **Step 4: Rodar a suíte inteira da API e ver passar.**
- [ ] **Step 5: Commit** — `fix: log só para administrador e exclusão recusada de setor e categoria em uso`

### Task 2: Cadastros num lugar só

**Files:**
- Create: `src/lib/cadastros.ts`, `src/hooks/useCadastros.ts`
- Modify: `src/context/PatrimoniosContext.tsx`, `src/types/patrimonios.types.ts` (reexporta `Categoria`, `Setor` e `Usuario` de `cadastros.types`), `src/types/cadastros.types.ts` (saem os tipos do contexto e as cores), `src/services/controlapi.ts` (`register` recebe um objeto com `setor_id`), `src/context/BaixasContext.tsx`, `src/context/TransferenciasContext.tsx`
- Delete: `src/lib/registro.ts`; `createLog`, `getLog` e `exportLogs` de `controlapi.ts`
- Test: `src/lib/cadastros.test.ts`, `src/hooks/useCadastros.test.tsx`, `src/context/dadosCompartilhados.test.tsx`, `src/pages/AuthCallback.test.tsx` (passa a usar `PatrimoniosProvider`)

**Interfaces:**
- Produces:
  - `usePatrimonios()` ganha `aplicarCadastros(mudar: (c: Cadastros) => Cadastros): void`, com `Cadastros = { categorias; setores; usuarios }`
  - `useCadastros(): { criarCategoria(d); editarCategoria(id, d); excluirCategoria(id); criarSetor(d); editarSetor(id, d); excluirSetor(id); criarUsuario(d); editarUsuario(id, d); redefinirSenha(id, senha) }`, todas `Promise<void>`; falha sobe para quem chamou
  - `recortarCadastros(lista, busca)`, `recortarUsuarios(lista, busca)`, `ordenarCadastros(lista, ordem: Ordem<CampoC>)`, `CAMPOS_C = ['id', 'nome', 'criado']`
  - `usoDoSetor(id, { patrimonios, usuarios, transferencias }): string | null` e `usoDaCategoria(id, patrimonios): string | null` → `12 bens e 3 pessoas usam este setor.`, `1 bem usa esta categoria.`, ou nulo
  - `nomeRepetido(nome, lista: { id; nome }[], ignorar?: number): boolean` (sem ligar para caixa nem espaço nas pontas; para usuários, quem chama passa `username` como `nome`)

`CadastrosContext` só sai na Tarefa 4, com as telas antigas. Até lá, este gancho vive ao lado, e a chamada antiga a `register` é ajustada para o objeto novo.

- [ ] **Step 1: Escrever os testes que falham:** as regras acima, com singular, plural e as três partes juntas; criar, editar e excluir aparecem em `usePatrimonios()`; recusa da API rejeita e não muda a lista; criar usuário faz **uma** chamada, com `setor_id`; editar com setor vazio manda `setor_id: 0`; nome de usuário vai minúsculo e sem espaço nas pontas; criar e aprovar baixa não chamam `/logs/`.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar e ver passar**, e a verificação padrão.
- [ ] **Step 5: Commit** — `feat: cadastros compartilhados entre as telas, e log gravado só pela API`

### Task 3: API simulada grava cadastros

**Files:**
- Modify: `simulado/servidor.ts`, `simulado/dados.ts` (ações e entidades do log como as da API)
- Test: `simulado/servidor.test.ts`

**Interfaces:**
- Produces: escrita em memória de `/categorias/`, `/setores/`, `/register` e `PUT /users/{id}`, com as recusas da API (inclusive as da Tarefa 1); `/users/emails` devolve os e-mails gravados, só para Administrador; `GET /logs/` respeita `skip`, `limit` e `busca`, só para Administrador. Texto que começa com `falha` → 500.

- [ ] **Step 1: Escrever os testes que falham:** criar, editar, excluir; excluir em uso → 400; nome repetido → 400; Gestor → 403; usuário repetido e e-mail repetido → 400; `setor_id: 0` tira o setor; log paginado e filtrado; Gerente no log → 403. O teste "escrita não finge que gravou" passa a usar uma rota ainda não prevista.
- [ ] **Step 2: Rodar e ver falhar.** — `npx vitest run simulado/servidor.test.ts`
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar e ver passar.**
- [ ] **Step 5: Commit** — `feat: API simulada grava cadastros`

### Task 4: Tela de Cadastros

**Files:**
- Modify: `src/pages/CadastrosBasicos.tsx` (reescrita), `src/router.tsx`, `src/router.test.tsx`, `src/main.tsx`, `src/test/padroes.test.ts`
- Create: `src/components/cadastros/ListaDeCadastros.tsx` (categorias e setores), `src/components/cadastros/CadastroModal.tsx`, `src/components/cadastros/ListaDeUsuarios.tsx`, `src/components/cadastros/SenhaModal.tsx`
- Modify: `src/components/cadastros/UsuarioModal.tsx` (reescrita)
- Delete: `src/context/CadastrosContext.tsx`, `CategoriasTab.tsx`, `SetoresTab.tsx`, `UsuariosTab.tsx`, `CategoriaModal.tsx`, `SetorModal.tsx`
- Test: `src/pages/CadastrosBasicos.test.tsx`

**Interfaces:**
- Consumes: Tarefas 2 e 3; `BarraDeFiltros`, `EstadoDaLista`, `AcaoDaLinha`, `Ficha`, `ConfirmDialog`, `SeletorDaLista`, `useListaNoEndereco` (com `aba` e `busca` como filtros; "Limpar" limpa só a busca), `Tabs`
- Produces: `CadastroModal({ tipo: 'categoria' | 'setor', pedido: 'criar' | Categoria | Setor | null, aoFechar })`, `UsuarioModal({ pedido: 'criar' | Usuario | null, aoFechar })`, `SenhaModal({ usuario: Usuario | null, aoFechar })`

- [ ] **Step 1: Escrever os testes que falham**, com `PatrimoniosProvider` e `TransferenciasProvider` reais e `services/controlapi` simulado:
  - "abas por perfil; `?aba=usuarios` sem ser Administrador cai em Categorias e não pede e-mails"; "trocar de aba limpa a busca";
  - "ações por perfil": Administrador e Gerente gravam categoria e setor; Gestor e Usuário só veem;
  - "busca sem acento, ordem e total";
  - "criar e editar: 2 letras, só espaços e nome repetido não enviam; recusa aparece na janela, com o que foi digitado; duplo clique cria um só";
  - "excluir em uso diz o que está ligado e não oferece excluir; sem uso pede confirmação; recusa fica na janela";
  - "usuário: senha curta e confirmação diferente não enviam; nome repetido e e-mail repetido marcam o campo certo; 422 marca o e-mail";
  - "e-mails que não carregam: salvar não manda o campo, e a janela avisa"; "o campo de e-mail espera a lista chegar";
  - "tirar o setor de alguém funciona"; "não há botão de excluir usuário";
  - "redefinir senha manda só a senha";
  - "setor criado aqui aparece na lista de setores de Patrimônios".
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar.** Janelas no molde de `InventarioModal.tsx` (trava `emCurso`, recusa em `Alert`, foco no campo inválido); aviso de sucesso pelo `toast`. Senha com `autoComplete="new-password"`, e o que foi digitado some ao fechar.
- [ ] **Step 4: Rodar e ver passar**, e a verificação padrão.
- [ ] **Step 5: Commit** — `feat: Cadastros no design system`

### Task 5: Log de Auditoria

**Files:**
- Create: `src/lib/logs.ts`
- Modify: `src/hooks/useLogs.ts` (reescrita), `src/pages/Logs.tsx` (reescrita), `src/types/logs.types.ts` (fica só `Log`), `src/services/controlapi.ts`, `src/main.tsx`, `src/router.tsx`, `src/router.test.tsx`, `src/test/padroes.test.ts`
- Delete: `src/context/LogsContext.tsx`, `src/components/layout/TelaAntiga.tsx`
- Test: `src/lib/logs.test.ts`, `src/pages/Logs.test.tsx`

**Interfaces:**
- Produces:
  - `listLogs(p: { skip: number; limit: number; busca?: string }): Promise<{ total: number; logs: Log[] }>`
  - `nomeDaAcao(acao): string`, `nomeDaEntidade(entidade): string`, `termoDaBusca(texto): string` (nome legível exato vira o termo gravado; o resto passa como veio)
  - `useLogs(busca: string, pagina: number): { logs; total; carregando; atualizando; erro; atualizar(): Promise<void> }`

- [ ] **Step 1: Escrever os testes que falham:** nomes conhecidos e desconhecidos; `termoDaBusca('Usuário')` = `users`; página pede `skip` 10 e `limit` 10; buscar volta à página 1; resposta atrasada é descartada; `?pagina=99` com 25 registros vai para a 3; vazio com e sem busca; erro oferece tentar de novo; falha ao atualizar mantém a lista e avisa; detalhe mostra ação, quem, quando e o conteúdo gravado, com texto longo quebrando; registro sem detalhes diz isso; nada é buscado antes de abrir a tela.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar.** Página no molde das outras listas; a ação é o botão que abre o detalhe. Em `router.test.tsx` sai o teste da moldura antiga, e as duas rotas entram na lista do visual novo.
- [ ] **Step 4: Rodar e ver passar**, e a verificação padrão.
- [ ] **Step 5: Commit** — `feat: Log de Auditoria no design system`

### Task 6: Conferência, documentação e revisão

**Files:**
- Modify: `CLAUDE.md` (contextos que saíram, simulado grava cadastros, log só pela API, sem `TelaAntiga`)

- [ ] **Step 1:** `npm run dev:simulado`, a 1366px e 390px, claro e escuro, com os quatro usuários: as duas tabelas acima item a item; criar, editar e excluir de cada tipo; `falha`; nome de 100 letras sem espaço; caminho principal só com o teclado; Esc em cada janela. Esperado: nenhum erro novo no console e `main` sem rolagem lateral.
- [ ] **Step 2:** Documentar e commit `docs: Cadastros e Log migrados`.
- [ ] **Step 3:** Revisão independente da etapa inteira, um passe de correção e push. Publicar a API, conferir que subiu e que o login e as listas respondem, depois o front. Conferir em produção só com leitura. Exclusão recusada **não** se testa em produção.
