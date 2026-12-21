/**
 * Login com Microsoft (Entra ID), do lado do front. Copiado do ChamadosHS (card #2985).
 *
 * Fluxo: o botão NAVEGA para `/auth/microsoft` da API (não é `fetch` — a API
 * responde com redirect para a Microsoft, em outro domínio); a Microsoft
 * devolve a pessoa à API, que manda o navegador para `/auth/callback?ticket=`;
 * a página de callback troca o ticket pelo token de sempre.
 *
 * Desenho: ChamadosHS/docs/superpowers/specs/2026-12-14-login-microsoft-design.md.
 */

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'https://authapicontrolhs.healthsafetytech.com';

/** Para onde o botão navega. */
export const URL_LOGIN_MICROSOFT = `${API_BASE_URL}/auth/microsoft`;

// Nonce deste navegador: prova, na volta, que foi ELE quem clicou no botão.
// Sem isso, alguém com conta para no redirect do próprio login, pega o
// ?ticket= e manda o link a outra pessoa, que entraria na conta dele (login
// CSRF). sessionStorage: some quando a aba fecha, e não vaza entre abas.
const CHAVE_NONCE = 'sso_nonce';

/** Grava o nonce e devolve a URL do login. Storage bloqueado: segue sem nonce. */
export function prepararLoginMicrosoft(): string {
  try {
    sessionStorage.setItem(CHAVE_NONCE, crypto.randomUUID());
  } catch {
    // Sem storage a volta vai recusar o ticket; o login por senha segue.
  }
  return URL_LOGIN_MICROSOFT;
}

/** Diz se este navegador iniciou o login, e queima o nonce (uso único). */
export function consumirNonceSso(): boolean {
  try {
    const existe = sessionStorage.getItem(CHAVE_NONCE) !== null;
    sessionStorage.removeItem(CHAVE_NONCE);
    return existe;
  } catch {
    return false;
  }
}

/** Uma função, e não `window.location` solto no componente: o teste simula esta. */
export function irParaLoginMicrosoft(): void {
  window.location.assign(prepararLoginMicrosoft());
}

/** O que a página de callback diz quando a troca não dá certo. */
export const TICKET_INVALIDO = 'Link de acesso inválido ou expirado.';

/**
 * O que dizer quando a volta da Microsoft chega em `/login?erro_sso=<código>`.
 * Os códigos vêm da API (`auth.py`, login com Microsoft). Código desconhecido
 * cai na mensagem genérica: a tela nunca fica calada.
 */
const MENSAGENS: Record<string, string> = {
  usuario_nao_encontrado:
    'Sua conta Microsoft não tem acesso ao ControlHS. Fale com a TI.',
  cancelado: 'Login com Microsoft cancelado.',
};

const GENERICA =
  'Não foi possível entrar com a Microsoft. Tente de novo ou use usuário e senha.';

export function mensagemDeErroSso(codigo: string | null): string | null {
  if (!codigo) return null;
  return MENSAGENS[codigo] ?? GENERICA;
}
