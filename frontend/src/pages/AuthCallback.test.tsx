import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

/**
 * Volta do login com Microsoft (card #2985).
 *
 * Defeito que motivou (21/12/2026): na volta da Microsoft, a pessoa caía na
 * tela de login em vez de entrar. Os contexts de dados carregavam sem token,
 * levavam 401, e o interceptador mandava para /login antes de o ticket ser
 * trocado. Estes testes falham se a página deixar de trocar o ticket (uma vez
 * só, e só com o nonce deste navegador) ou se um context voltar a chamar a API
 * sem token.
 */

vi.mock('../services/controlapi', () => ({
  trocarTicketSso: vi.fn(),
  getMe: vi.fn(),
  login: vi.fn(),
  listPatrimonios: vi.fn(),
  listCategorias: vi.fn(),
  listSetores: vi.fn(),
  listUsuarios: vi.fn(),
}));

vi.mock('../assets/logo.png', () => ({ default: 'logo.png' }));

import * as controlapi from '../services/controlapi';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { PatrimoniosProvider } from '../context/PatrimoniosContext';
import AuthCallback from './AuthCallback';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const api = vi.mocked(controlapi);
let raiz: Root;
let caixa: HTMLDivElement;

async function abrirCallback(ticket: string | null) {
  window.history.replaceState(null, '', ticket ? `/auth/callback?ticket=${ticket}` : '/auth/callback');
  caixa = document.createElement('div');
  document.body.appendChild(caixa);
  raiz = createRoot(caixa);
  await act(async () => {
    raiz.render(
      <ThemeProvider>
        <AuthProvider>
          <PatrimoniosProvider>
            <MemoryRouter initialEntries={['/auth/callback']}>
              <Routes>
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/dashboard" element={<p>painel</p>} />
              </Routes>
            </MemoryRouter>
          </PatrimoniosProvider>
        </AuthProvider>
      </ThemeProvider>,
    );
  });
  // Deixa as promessas da troca terminarem.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  api.trocarTicketSso.mockResolvedValue({ access_token: 'tok' });
  api.getMe.mockResolvedValue({ id: 3, username: 'ciclano', role: { name: 'Usuário' }, setor_id: null });
  api.listPatrimonios.mockResolvedValue([]);
  api.listCategorias.mockResolvedValue([]);
  api.listSetores.mockResolvedValue([]);
  api.listUsuarios.mockResolvedValue([]);
});

afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
});

describe('AuthCallback', () => {
  it('com ticket e nonce, troca uma vez e vai para o dashboard', async () => {
    sessionStorage.setItem('sso_nonce', 'x');

    await abrirCallback('abc');

    expect(api.trocarTicketSso).toHaveBeenCalledTimes(1);
    expect(api.trocarTicketSso).toHaveBeenCalledWith('abc');
    expect(caixa.textContent).toContain('painel');
    expect(localStorage.getItem('username')).toBe('ciclano');
    expect(window.location.search).not.toContain('ticket');
  });

  it.each(['light', 'dark'])('entrar mantém o tema escolhido (%s)', async (tema) => {
    localStorage.setItem('theme', tema);
    sessionStorage.setItem('sso_nonce', 'x');

    await abrirCallback('abc');

    expect(caixa.textContent).toContain('painel');
    expect(localStorage.getItem('theme')).toBe(tema);
    expect(document.documentElement.classList.contains('dark')).toBe(tema === 'dark');
  });

  it('sem nonce (link de outra pessoa), não troca e mostra o erro', async () => {
    await abrirCallback('abc');

    expect(api.trocarTicketSso).not.toHaveBeenCalled();
    expect(caixa.textContent).toContain('Link de acesso inválido ou expirado.');
  });

  it('sem ticket, não troca', async () => {
    sessionStorage.setItem('sso_nonce', 'x');

    await abrirCallback(null);

    expect(api.trocarTicketSso).not.toHaveBeenCalled();
    expect(caixa.textContent).toContain('Voltar para o login');
  });

  it('ticket recusado pela API mostra o erro', async () => {
    sessionStorage.setItem('sso_nonce', 'x');
    api.trocarTicketSso.mockRejectedValue({ response: { status: 400 } });

    await abrirCallback('vencido');

    expect(caixa.textContent).toContain('Link de acesso inválido ou expirado.');
  });
});

describe('contexts de dados e o login', () => {
  async function montarDados() {
    caixa = document.createElement('div');
    document.body.appendChild(caixa);
    raiz = createRoot(caixa);
    await act(async () => {
      raiz.render(
        <AuthProvider>
          <PatrimoniosProvider>
            <p>ok</p>
          </PatrimoniosProvider>
        </AuthProvider>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }

  it('sem token, não chamam a API (o 401 mandaria para o login)', async () => {
    await montarDados();

    expect(api.listCategorias).not.toHaveBeenCalled();
  });

  it('com sessão salva, carregam', async () => {
    localStorage.setItem('access_token', 'tok');
    localStorage.setItem('id', '1');
    localStorage.setItem('username', 'admin');
    localStorage.setItem('role', 'Administrador');

    await montarDados();

    expect(api.listCategorias).toHaveBeenCalledTimes(1);
  });
});
