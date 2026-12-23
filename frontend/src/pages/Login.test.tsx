import { act } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../services/controlapi', () => ({
  login: vi.fn(),
  getMe: vi.fn(),
  trocarTicketSso: vi.fn(),
  ssoAtivo: vi.fn(),
}));

import * as controlapi from '../services/controlapi';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { mensagemDeErroSso } from '../lib/sso';
import { assentar, montar } from '../test/montar';
import Login from './Login';

const api = vi.mocked(controlapi);
let desmontar = () => {};

async function abrir(endereco = '/login') {
  window.history.replaceState(null, '', endereco);
  const r = await montar(
    <ThemeProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={<p>painel</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  );
  desmontar = r.desmontar;
  return r.caixa;
}

const campo = (caixa: Element, rotulo: string) =>
  [...caixa.querySelectorAll('input')].find((i) =>
    i.labels?.[0]?.textContent?.includes(rotulo),
  )!;

const botao = (caixa: Element, texto: string) =>
  [...caixa.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);

async function digitar(input: HTMLInputElement, valor: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, valor);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function entrar(caixa: Element) {
  await digitar(campo(caixa, 'Usuário'), 'ciclano');
  await digitar(campo(caixa, 'Senha'), 'segredo');
  await act(async () => botao(caixa, 'Entrar')!.click());
  await assentar();
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  document.documentElement.classList.remove('dark');
  api.ssoAtivo.mockResolvedValue(false);
  api.login.mockResolvedValue({ access_token: 'tok' });
  api.getMe.mockResolvedValue({ id: 3, username: 'ciclano', role: { name: 'Usuário' }, setor_id: null });
});
afterEach(() => desmontar());

describe('Login', () => {
  it.each(['light', 'dark'])('entra e mantém o tema escolhido (%s)', async (tema) => {
    localStorage.setItem('theme', tema);
    const caixa = await abrir();

    await entrar(caixa);

    expect(api.login).toHaveBeenCalledWith('ciclano', 'segredo');
    expect(caixa.textContent).toContain('painel');
    expect(localStorage.getItem('theme')).toBe(tema);
    expect(document.documentElement.classList.contains('dark')).toBe(tema === 'dark');
  });

  it('diz quanto esperar depois de muitas tentativas', async () => {
    const detail = 'Muitas tentativas de login. Tente de novo em 15 minutos.';
    api.login.mockRejectedValue({ response: { status: 429, data: { detail } } });
    const caixa = await abrir();

    await entrar(caixa);

    expect(caixa.querySelector('[role="alert"]')?.textContent).toContain(detail);
  });

  it('mostra o erro de senha', async () => {
    api.login.mockRejectedValue({ response: { status: 401 } });
    const caixa = await abrir();

    await entrar(caixa);

    expect(caixa.querySelector('[role="alert"]')?.textContent).toContain(
      'Usuário ou senha incorretos.',
    );
  });

  it('mostra o erro da volta da Microsoft e limpa o endereço', async () => {
    const caixa = await abrir('/login?erro_sso=sem_conta');

    expect(caixa.querySelector('[role="alert"]')?.textContent).toContain(
      mensagemDeErroSso('sem_conta'),
    );
    expect(window.location.search).toBe('');
  });

  it('só oferece a Microsoft quando ela está ativa', async () => {
    expect(botao(await abrir(), 'Entrar com Microsoft')).toBeUndefined();
    desmontar();
    api.ssoAtivo.mockResolvedValue(true);
    expect(botao(await abrir(), 'Entrar com Microsoft')).toBeDefined();
  });

  it('mostra e oculta a senha', async () => {
    const caixa = await abrir();
    const senha = campo(caixa, 'Senha');
    const alternar = (nome: string) =>
      act(async () => caixa.querySelector<HTMLElement>(`button[aria-label="${nome}"]`)!.click());

    expect(senha.type).toBe('password');
    await alternar('Mostrar senha');
    expect(senha.type).toBe('text');
    await alternar('Ocultar senha');
    expect(senha.type).toBe('password');
  });
});
