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
  Theme → Auth → Transferencias → Patrimonios → Cadastros → Dashboard.
- Docs longos: `backend/README.md`, `backend/DEPLOY.md`, `frontend/README.md`.
- `backend/docker-compose.yml` e `backend/traefik/` são da época antes do Easypanel: produção
  não usa.

## Rodar

Comandos rodam **de dentro** da pasta da parte. Não há testes automatizados ainda.

- frontend: `cd frontend && npm ci && npm run dev` (5173) / `npm run build`.
  **Armadilha:** o proxy do `vite.config.ts` aponta para a **API de produção**: dev local
  mexe em dado real.
- backend: `cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload`.
  O `Settings` (`app/core/config.py`) lê `.env` do diretório atual e exige `DATABASE_URL` e
  `SECRET_KEY`. Não há `.env` local neste repo; nunca copiar o de produção.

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

- Dado se altera pela API, em nome do Erick; banco direto só para estrutura.
- A tabela `users` tem `username`, sem e-mail (até o login Microsoft).

## Autenticação

- **Senha:** `POST /login` (JSON) devolve JWT HS256 com `user_id`, `username`, `role`,
  `setor_id`. Rotas protegidas usam `Depends(get_current_user)` (`core/security.py`).
- Perfis: Administrador (tudo, usuários, aprova baixa), Gestor (cadastra, aprova
  transferência), Colaborador (vê e pede transferência). No front, `/logs` só para
  administrador (`RequireAdmin`); quem protege de fato é a API.
- **Microsoft (Entra ID):** em implantação (card #2985), copiado do ChamadosHS
  (`~/github/ChamadosHS/docs/superpowers/specs/2026-12-14-login-microsoft-design.md`).
  O registro do app no Entra ID e os segredos `MS_*` ficam com o Erick.

## Regras do domínio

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
