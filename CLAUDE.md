# CLAUDE.md

ControlHS: controle de patrimônio da Health & Safety (cadastro, transferência com aprovação,
baixa, inventário, anexos e log de auditoria). Código, comentários, interface e commit em
**português do Brasil**.

## Trabalho em andamento: card #2985 do TaskHS

Deixar o ControlHS igual ao **ChamadosHS** (`~/github/ChamadosHS`, unificado em 14/12/2026):
um repositório só e entrada com Microsoft. Leia o `CLAUDE.md` do ChamadosHS antes de começar:
é o modelo de estrutura, de deploy e de login.

1. **Unificar aqui, no `controlhs`, com o histórico dos dois.** O front vai para `frontend/`.
   A API vem do repositório `login-controlhs` (`~/github/login-controlhs`) para `backend/`.
   Faça como no ChamadosHS: primeiro mova os arquivos para a subpasta em cada repositório,
   depois traga a API com `merge --allow-unrelated-histories`. Os hashes antigos continuam valendo.
   Não crie um repositório `ControlHS` novo: no Windows, `controlhs` e `ControlHS` são a mesma
   pasta. Se quiser o nome com maiúsculas, renomeie no GitHub (os links antigos redirecionam).
2. **Tirar `node_modules/` (~19 mil arquivos) e `dist/` do git.** Estão versionados por engano
   (o `.gitignore` já os ignora). Use `git rm -r --cached`.
3. **Easypanel** (projeto `erick`): hoje os dois serviços leem a raiz de cada repositório. Depois
   de unificar, o `controlhs-sistema` passa a ler `/frontend`, e o `controlhs-api` lê o repositório
   `controlhs` em `/backend`. Faça o deploy e confira que tudo continua igual. Só então avance.
4. **Login Microsoft (Entra ID)**, somado à senha, copiado do ChamadosHS:
   `ChamadosHS/docs/superpowers/specs/2026-12-14-login-microsoft-design.md` e o plano em
   `.../plans/`. **A tabela `users` não tem e-mail** (só `username`): é preciso migration
   da coluna (única, normalizada) e preencher o e-mail de cada usuário. Usuário sem e-mail
   continua entrando só com senha. O registro do app no Entra ID e os segredos `MS_*` ficam
   com o Erick.
5. Arquivar o `login-controlhs` no GitHub. Acrescentar o `controlhs` ao helper
   `~/projetos/apis/apis.py` (login `POST /login`, ver `backend/app/api/auth.py`).
6. Ao fim de cada etapa, marcar o item na checklist do card #2985 pelo `apis.py`.
   Depois da unificação, reescrever este arquivo no formato do ChamadosHS e apagar esta seção.

## Como está hoje (antes da unificação)

| | Repositório | Produção | Serviço Easypanel |
|---|---|---|---|
| Front | `controlhs` (este) | controlhs.healthsafetytech.com | `erick_controlhs-sistema` |
| API | `login-controlhs` | authapicontrolhs.healthsafetytech.com | `erick_controlhs-api` (volume `controlhs-uploads` em `/app/uploads`) |
| Banco | — | PostgreSQL | `erick_controlhs-banco` |

Produção roda exatamente o último commit de cada repositório (front `07db760`, API `bb833f5`).
Homologação (`erick-homo_controlhs-*`) existe, mas está parada (0 réplicas).

### Front (`src/`)

- React 19 + TypeScript + Vite + Tailwind 3.4, React Router 6, Axios. Servido por nginx (`dockerfile` em duas etapas).
- Toda chamada à API passa por `src/services/controlapi.ts`: põe o token e manda para o login em caso de 401.
- Estado em contexts (`src/context/`), aninhados em `src/main.tsx`: Theme → Auth → Transferencias →
  Patrimonios → Cadastros → Dashboard.
- Perfis: Administrador (tudo, usuários, aprova baixa), Gestor (cadastra, aprova transferência),
  Colaborador (vê e pede transferência). `/logs` só para administrador (`RequireAdmin`).
- `npm run dev` (5173) / `npm run build`. Não há testes.
- **Armadilha:** o proxy do `vite.config.ts` aponta para a **API de produção**. Dev local mexe em dado real.

### API (`login-controlhs/app/`)

- FastAPI 0.110 + SQLAlchemy 2 + PostgreSQL, JWT (python-jose) e bcrypt. Gunicorn com Uvicorn, porta 9091.
- `api/` tem um arquivo por domínio: auth, patrimonios, categorias, setores, transferencias, baixas,
  inventarios, anexos, logs_auditoria. As rotas ficam **sem** prefixo `/api/v1` (`/login`, `/me`, `/patrimonios/`...).
- Login: `POST /login` devolve um JWT com `user_id`, `username`, `role`, `setor_id`. Rotas protegidas usam
  `Depends(get_current_user)` (`core/security.py`).
- Transferência: criar → `/{id}/aprovar` (com `efetivar_automaticamente` opcional) ou `/{id}/rejeitar` →
  `/{id}/efetivar`.
- Anexos em `uploads/anexos/`, limite de 10 MB (middleware `LimitUploadSize`). CORS em `settings.CORS_ORIGINS`.
- **Sem Alembic e sem pasta de migrations:** o schema vem dos models. Mudança de estrutura é SQL
  aplicado à mão. Há um `migration_baixas_aprovacao.sql` solto na raiz. Na unificação, crie
  `backend/migrations/` como no ChamadosHS.

## Regras

- **Repositório público** (conta pessoal do Erick). Senha, string de conexão, IP de servidor e dado
  de pessoa não entram, nem em `.md`. `git add` por caminho, nunca `-A`. `.env` local é cópia da
  produção: nunca abrir nem imprimir.
- Dado se altera pela API, em nome do Erick. Banco direto só para estrutura (migration).
- **Push não publica** (sem webhook): deploy manual pelo Easypanel, VPS `ssh hs-apps`. Sem Docker no
  PC do Erick: no recesso, teste em produção. Ordem: migration → API → front.
- Git: equipe pequena, commit e push direto na `main`, sem branch nem PR.
