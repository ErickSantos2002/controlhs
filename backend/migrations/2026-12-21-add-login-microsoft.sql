-- ============================================
-- MIGRATION: e-mail do usuário + login com Microsoft (Entra ID)
-- ============================================
--
-- Card #2985. Desenho copiado do ChamadosHS
-- (ChamadosHS/backend/migrations/2026-12-14-add-login-microsoft.sql).
--
-- Aplicar ANTES de subir a API que lê `users.email`: o model declara a coluna,
-- e todo SELECT em `users` passa a pedi-la. Com o banco antigo, o código novo
-- derruba até o login por senha.
--
-- É aditiva e idempotente (rodar duas vezes não faz nada na segunda):
--   - coluna anulável: nenhuma linha existente muda;
--   - índice único parcial e CHECK sobre uma coluna toda NULL não recusam nada;
--   - tabela nova, que ninguém lê até o código do login Microsoft subir.
-- Rodar antes do deploy é seguro mesmo que o deploy atrase, e voltar a imagem
-- anterior depois de aplicada também.
--
-- Reversão (só antes de algum e-mail ser gravado; depois apaga o vínculo das
-- contas com a Microsoft):
--   DROP TABLE IF EXISTS sso_tickets;
--   ALTER TABLE users DROP CONSTRAINT IF EXISTS ck_users_email_normalizado;
--   DROP INDEX IF EXISTS uq_users_email;
--   ALTER TABLE users DROP COLUMN IF EXISTS email;
--
-- --------------------------------------------
-- DECISÕES
-- --------------------------------------------
--
-- 1. `email` é a chave do login com Microsoft: o e-mail que o Graph devolve
--    acha o usuário. Por isso único: dois usuários com o mesmo e-mail seriam
--    uma conta Microsoft entrando em qualquer um dos dois.
--
-- 2. CHECK de normalização: a API grava `lower(strip(...))` e a busca do
--    callback compara por igualdade. Um `UPDATE` por fora com maiúscula faria a
--    pessoa não entrar sem pista do motivo; o CHECK recusa na hora.
--
-- 3. `sso_tickets` guarda o sha256 do ticket, nunca o ticket nem o JWT: quem
--    lê o banco não entra na conta de ninguém. `expira_em` é UTC sem fuso,
--    calculado pela API. ON DELETE CASCADE porque ticket não é evidência.
--
-- ============================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email
    ON users (email)
    WHERE email IS NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ck_users_email_normalizado'
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT ck_users_email_normalizado
            CHECK (email IS NULL OR email = lower(btrim(email)));
    END IF;
END $$;

COMMENT ON COLUMN users.email IS 'E-mail corporativo, normalizado; é por ele que o login com Microsoft acha a conta';

CREATE TABLE IF NOT EXISTS sso_tickets (
    ticket_hash VARCHAR(64) PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expira_em TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sso_tickets_expira_em ON sso_tickets (expira_em);

COMMENT ON TABLE sso_tickets IS 'Ticket de uso único (60 s) entre a volta da Microsoft e o front; só o hash';

-- Conferência: deve listar a coluna, o índice, o CHECK e a tabela.
SELECT column_name, data_type FROM information_schema.columns
 WHERE table_name = 'users' AND column_name = 'email';
SELECT indexname FROM pg_indexes WHERE indexname = 'uq_users_email';
SELECT conname FROM pg_constraint WHERE conname = 'ck_users_email_normalizado';
SELECT to_regclass('public.sso_tickets') AS sso_tickets;

-- ============================================
-- FIM DA MIGRATION
-- ============================================
