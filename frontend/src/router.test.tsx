import { afterEach, describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { assentar, montar } from './test/montar';
import { AuthContext } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';

/** Quem vê o quê em cada endereço. As páginas são trocadas por um texto. */

vi.mock('./pages/Login', () => ({ default: () => <p>tela de login</p> }));
vi.mock('./pages/AuthCallback', () => ({ default: () => <p>volta da Microsoft</p> }));
vi.mock('./pages/Dashboard', () => ({ default: () => <p>pagina</p> }));
vi.mock('./pages/Patrimonios', () => ({ default: () => <p>pagina</p> }));
vi.mock('./pages/PatrimonioPagina', () => ({ default: () => <p>pagina</p> }));
vi.mock('./pages/Transferencias', () => ({ default: () => <p>pagina</p> }));
vi.mock('./pages/Baixas', () => ({ default: () => <p>pagina</p> }));
vi.mock('./pages/Inventarios', () => ({ default: () => <p>pagina</p> }));
vi.mock('./pages/InventarioConferencia', () => ({ default: () => <p>pagina</p> }));
vi.mock('./pages/CadastrosBasicos', () => ({ default: () => <p>pagina</p> }));
vi.mock('./pages/Logs', () => ({ default: () => <p>pagina de log</p> }));

import AppRoutes from './router';

let desmontar = () => {};
afterEach(() => desmontar());

async function abrir(endereco: string, role: string | null) {
  const auth = {
    user: role ? { id: 1, username: 'fulano', role } : null,
    loading: false,
    logout: () => {},
  } as unknown as React.ContextType<typeof AuthContext>;
  const r = await montar(
    <ThemeProvider>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[endereco]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  );
  desmontar = r.desmontar;
  // Páginas preguiçosas: espera o import resolver, com folga para a máquina ocupada.
  await vi.waitFor(async () => {
    await assentar();
    expect(r.caixa.textContent).not.toContain('Carregando');
  }, 4000);
  return r.caixa;
}

describe('rotas', () => {
  it('sem sessão, vai para o login sem desenhar o menu', async () => {
    const caixa = await abrir('/patrimonios', null);
    expect(caixa.textContent).toContain('tela de login');
    expect(caixa.querySelector('aside')).toBeNull();
  });

  it('Gestor em /logs vê Acesso negado dentro da casca', async () => {
    const caixa = await abrir('/logs', 'Gestor');
    expect(caixa.querySelector('aside')).not.toBeNull();
    expect(caixa.querySelector('main')!.textContent).toContain('Acesso negado');
    expect(caixa.textContent).not.toContain('pagina de log');
  });

  it('Administrador em /logs vê a página', async () => {
    const caixa = await abrir('/logs', 'Administrador');
    expect(caixa.querySelector('main')!.textContent).toContain('pagina de log');
  });

  it.each(['Administrador', null])('endereço inexistente é 404 sem casca (%s)', async (perfil) => {
    const caixa = await abrir('/nao-existe', perfil);
    expect(caixa.textContent).toContain('Página não encontrada');
    expect(caixa.querySelector('aside')).toBeNull();
  });

  it.each([
    '/logs',
  ])('%s está na moldura das telas antigas', async (endereco) => {
    const caixa = await abrir(endereco, 'Administrador');
    const moldura = caixa.querySelector('main [data-tela-antiga]');
    expect(moldura?.textContent).toContain('pagina');
  });

  it.each([
    '/dashboard',
    '/inventarios',
    '/inventarios/1/conferencia',
    '/patrimonios',
    '/patrimonios/1',
    '/transferencias',
    '/baixas',
    '/cadastros',
  ])('%s já é do visual novo, fora da moldura', async (endereco) => {
    const caixa = await abrir(endereco, 'Administrador');
    expect(caixa.querySelector('main')!.textContent).toContain('pagina');
    expect(caixa.querySelector('[data-tela-antiga]')).toBeNull();
  });

  it('a raiz leva ao dashboard', async () => {
    const caixa = await abrir('/', 'Usuário');
    expect(caixa.querySelector('a[aria-current="page"]')?.textContent).toContain('Dashboard');
  });
});
