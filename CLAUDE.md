# CLAUDE.md

ControlHS: controle de patrimônio da Health & Safety (cadastro, transferência com aprovação,
baixa, inventário, anexos e log de auditoria). Um repo, duas partes. Código, comentários,
interface e commit em **português do Brasil**.

## Mapa

| Pasta | O que é | Antigo repositório |
|---|---|---|
| `backend/` | API FastAPI 0.110 + SQLAlchemy 2 + PostgreSQL, Python 3.11, porta 9091 | `login-controlhs` (arquivado) |
| `frontend/` | React 19 + TypeScript + Vite + Tailwind 3.4, servido por nginx | `controlhs` (este) |

- `backend/app/`: `api/` (um arquivo por domínio: auth, patrimonios, categorias, setores,
  transferencias, baixas, inventarios, anexos, logs_auditoria), `core/` (config, segurança),
  `models/`, `schemas/`, `utils/` (`db.py`, `logs.py`). Rotas **sem** prefixo `/api/v1`
  (`/login`, `/me`, `/patrimonios/`...), montadas em `backend/app/main.py`.
- `frontend/src/`: toda chamada à API passa por `services/controlapi.ts` (põe o token e manda
  para o login em caso de 401). Estado em `context/`, aninhados em `main.tsx`:
  Theme → Auth → Patrimonios → Transferencias → Baixas → Inventario. Bens, categorias, setores e usuários vêm de
  `usePatrimonios()`, que as telas compartilham; cadastro se grava por `hooks/useCadastros.ts`,
  que já muda a lista de todas; carga nova usa `hooks/useCarga.ts` (falha com dado na tela só avisa).
- Lista nova: `components/BarraDeFiltros.tsx`, `components/PecasDaLista.tsx` e
  `hooks/useListaNoEndereco.ts` (filtro, ordem e página no endereço); regras em `lib/`
  (modelo: `pages/Transferencias.tsx` e `lib/transferencias.ts`). Aprovar e rejeitar:
  `components/DecisaoModal.tsx`. Uma janela por vez: as do kit fecham juntas com Esc.
- Dashboard: sem contexto próprio; contas em `lib/painel.ts` e pendências por perfil em
  `lib/pendencias.ts`, que conta com o mesmo filtro da lista que o link abre. Mudou quem aprova
  ou efetiva, muda lá também. Gráfico novo: `components/painel/Barras.tsx` (sem biblioteca).
- Visual: design system da HS. `src/design-system/` é **cópia do HelpHS, não se edita aqui**
  (origem em `VERSION.md`); kit em `components/ui/`, casca em `components/layout/`, menu em
  `lib/navegacao.ts`. `src/test/padroes.test.ts` reprova em todo o `src/` cor fixa, `dark:`,
  texto abaixo de 12px e `alert`/`confirm`/`prompt`. Desenho em
  `docs/superpowers/specs/2026-12-23-redesign-design-system-design.md`.
- Docs longos: `backend/README.md`, `backend/DEPLOY.md`, `frontend/README.md`.

## Rodar

Comandos rodam **de dentro** da pasta da parte.

- frontend: `cd frontend && npm ci && npm run dev` (5173) / `npm run build`.
  **Armadilha:** o proxy do `vite.config.ts` aponta para a **API de produção**: dev local
  mexe em dado real. Para ver tela, use `npm run dev:simulado` (localhost:5174): API de
  mentira (`frontend/simulado/`). Gravam em memória, até reiniciar: inventários e a
  conferência deles, bens, anexos, transferências, baixas e cadastros (o texto `falha` no título, na
  observação, no nome, na descrição ou no motivo simula erro); o resto da escrita responde 501. Usuários
  `admin`, `gerente`, `gestor`,
  `usuario`, com qualquer senha (`errada` simula o erro).
- backend: `cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload`.
  O `Settings` (`app/core/config.py`) lê `.env` do diretório atual e exige `DATABASE_URL` e
  `SECRET_KEY`. Não há `.env` local neste repo; nunca copiar o de produção.
- testes da API: `cd backend && .venv/Scripts/python -m pytest` (`pip install -r
  requirements-dev.txt`; há `.venv` local). SQLite em memória, `tests/conftest.py` põe as
  variáveis.
- testes do front: `cd frontend && npm test` (vitest + jsdom; `src/**/*.test.ts(x)`).

## Deploy

Manual, pelo Easypanel (projeto `erick`), um serviço por pasta. **Push na main não publica**
(sem webhook). VPS `ssh hs-apps`. Sem Docker no PC do Erick: no recesso, teste em produção.

| | Serviço | Lê | Produção |
|---|---|---|---|
| API | `erick_controlhs-api` | `controlhs` `/backend` (volume `controlhs-uploads` em `/app/uploads`) | authapicontrolhs.healthsafetytech.com |
| Front | `erick_controlhs-sistema` | `controlhs` `/frontend` | controlhs.healthsafetytech.com |
| Banco | `erick_controlhs-banco` | — | PostgreSQL |

- **Ordem:** migration pendente → API → front.
- O front chama a API por URL fixa no bundle; trocar exige rebuild. Nunca segredo em `VITE_*`.
- Homologação (`erick-homo_controlhs-*`) existe, mas está parada (0 réplicas).

## Banco

**Sem Alembic e sem `create_all`:** o schema vem dos models e mudança de estrutura é SQL
aplicado à mão no console, antes do deploy da API. Migrations novas vão em
`backend/migrations/` (como no ChamadosHS): aditivas, terminando com consultas que dizem se
já foram aplicadas. `backend/migration_baixas_aprovacao.sql` é da época anterior.

- Dado se altera pela API, em nome do Erick (helper `apis.py`, sistema `controlhs`);
  banco direto só para estrutura. Migration se aplica no container `erick_controlhs-banco`
  (`ssh hs-apps`) com `psql -v ON_ERROR_STOP=1 --single-transaction`.
- `users.email`: anulável, único, minúsculo (CHECK). Só administrador grava e vê
  (`GET /users/emails`); `/users`, `/users/{id}` e `/me` não mostram. Toda mudança vai ao
  log como `alteracao_de_email`.

## Autenticação

- **Senha:** `POST /login` (JSON) devolve JWT HS256 com `user_id`, `username`, `role`,
  `setor_id`. Rotas protegidas usam `Depends(get_current_user)` (`core/security.py`).
- **Limite de senha:** 10 erros por usuário ou 50 por IP em 15 minutos dão 429 no `/login`
  (`core/rate_limit.py`, modelo do ChamadosHS; em memória, conta por processo e zera ao reiniciar).
  A Microsoft não passa por ele, e senha nova dada pelo administrador libera o usuário na hora
  (o IP não).
- **Toda rota exige login.** A API **não sobe** se alguma ficar sem `get_current_user`
  (trava no fim de `app/main.py`); pública de propósito vai em `ROTAS_PUBLICAS`. Os routers
  de domínio põem o login em `APIRouter(dependencies=...)`; perfil com `exigir_perfil(...)`.
  Criar e alterar usuário, até a própria senha: só Administrador.
- Perfis: Administrador (tudo; só ele aprova baixa, mexe em usuário e lê o log), Gerente
  (categorias, setores, inventários, pede baixa), Gestor (cadastra bem; aprova transferência do
  setor dele), Usuário (vê e pede transferência dos próprios bens). No front, `/logs` só para
  administrador (`RequireAdmin`); quem protege de fato é a API. Quem grava o quê está na tabela
  de `backend/tests/test_permissoes_de_gravacao.py`: mudou o perfil na tela, muda lá e na rota.
- **Microsoft (Entra ID):** no ar desde 21/12/2026, copiado do ChamadosHS
  (`~/github/ChamadosHS/docs/superpowers/specs/2026-12-14-login-microsoft-design.md`), sem
  `/api/v1`: `/auth/sso/status`, `/auth/microsoft`, `/auth/microsoft/callback`,
  `/auth/sso/exchange`. Acha o usuário por `users.email`; sem e-mail, só senha. Ticket de 60 s
  em `sso_tickets` (só o hash). Desligado se faltar `MS_TENANT_ID`, `MS_CLIENT_ID`,
  `MS_CLIENT_SECRET` (o **Valor** do segredo, não o ID), `MS_REDIRECT_URI` ou `FRONTEND_URL`.
  O app do Entra e os segredos ficam com o Erick.
- **Armadilha do front:** os contexts de dados carregam só com token e recarregam quando ele
  muda. Não carregar sem token: o interceptador de `controlapi.ts` manda qualquer 401 fora de
  `/login` e `/auth/callback` para o login, e isso já quebrou a volta da Microsoft.

## Regras do domínio

- Setor ou categoria em uso não se exclui (a API responde 400): apagar limparia o campo de
  bens, pessoas, transferências e inventários. Não existe excluir usuário; para impedir a entrada, trocar a senha **e** tirar o e-mail.
- Log de auditoria: só a API grava (`registrar_log`), só Administrador lê. Ação ou entidade
  nova com nome de código ganha tradução nos dois lados: `frontend/src/lib/logs.ts` e
  `backend/app/utils/nomes_do_log.py` (a busca usa; um teste compara).
- Transferência: criar → `/{id}/aprovar` (com `efetivar_automaticamente` opcional) ou
  `/{id}/rejeitar` → `/{id}/efetivar`.
- Anexos em `uploads/anexos/`, limite de 10 MB (middleware `LimitUploadSize`).
  CORS em `settings.CORS_ORIGINS`.

## Regras transversais

- **Repositório público** (conta pessoal do Erick). Senha, string de conexão, IP de servidor
  e dado de pessoa não entram, nem em `.md`. `git add` por caminho, nunca `-A`.
- Mudou contrato da API? O tipo no front muda no mesmo commit.

## Git

Equipe pequena: commit e push direto na `main`, sem branch nem PR.

## Origem

Unificado em 21/12/2026 (card #2985): o `login-controlhs` (API) entrou em `backend/` com o
histórico completo, e o front foi para `frontend/`. Hashes antigos dos dois valem aqui.
O `login-controlhs` está arquivado no GitHub.
