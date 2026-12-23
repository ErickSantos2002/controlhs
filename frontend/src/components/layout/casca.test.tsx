import { act, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { montar } from '../../test/montar';
import { AuthContext } from '../../context/AuthContext';
import { ThemeProvider } from '../../context/ThemeContext';
import { gruposDoMenu } from '../../lib/navegacao';
import { AppLayout } from './AppLayout';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

const logout = vi.fn();
let desmontar = () => {};

async function desenhar(el: ReactElement, username = 'fulano', role = 'Administrador') {
  const auth = { user: { id: 1, username, role }, logout } as unknown as React.ContextType<
    typeof AuthContext
  >;
  const r = await montar(
    <ThemeProvider>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<p>tela de login</p>} />
            <Route path="*" element={el} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  );
  desmontar = r.desmontar;
  return r.caixa;
}

const clicar = (el: Element) => act(async () => (el as HTMLElement).click());
const teclar = (key: string) =>
  act(async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });

const menu = (props: Partial<Parameters<typeof Sidebar>[0]> = {}) => (
  <Sidebar recolhida={false} gavetaAberta={false} aoFecharGaveta={() => {}} {...props} />
);
const topo = (
  <Topbar
    menuRecolhido={false}
    gavetaAberta={false}
    aoAbrirGaveta={() => {}}
    aoAlternarMenu={() => {}}
  />
);

beforeEach(() => {
  logout.mockClear();
  localStorage.clear();
});
afterEach(() => {
  desmontar();
  desmontar = () => {};
});

it('trocar de página volta ao topo; mudar só a busca do endereço, não', async () => {
  let ir!: (para: string) => void;
  function Tela() {
    ir = useNavigate();
    return <AppLayout />;
  }
  const caixa = await desenhar(<Tela />);
  const main = caixa.querySelector('main')!;
  main.scrollTop = 300;
  await act(async () => ir('/dashboard?filtro=1'));
  expect(main.scrollTop).toBe(300);
  await act(async () => ir('/patrimonios'));
  expect(main.scrollTop).toBe(0);
});

describe('itens do menu', () => {
  it('são os sete de sempre, em três grupos', () => {
    const nomes = gruposDoMenu('Administrador').map((g) => [
      g.rotulo,
      g.itens.map((i) => i.rotulo),
    ]);
    expect(nomes).toEqual([
      ['Principal', ['Dashboard', 'Patrimônios']],
      ['Movimentação', ['Transferências', 'Baixas', 'Inventário']],
      ['Administração', ['Cadastros', 'Log de Auditoria']],
    ]);
  });

  it.each(['Gerente', 'Gestor', 'Usuário', undefined])('%s não vê o Log', (perfil) => {
    const destinos = gruposDoMenu(perfil).flatMap((g) => g.itens.map((i) => i.para));
    expect(destinos).toHaveLength(6);
    expect(destinos).not.toContain('/logs');
  });
});

describe('menu lateral', () => {
  it('mede 256px aberto e 72px recolhido', async () => {
    const aberto = await desenhar(menu());
    expect(aberto.querySelector('aside')!.classList).toContain('md:w-64');
    desmontar();
    const recolhido = await desenhar(menu({ recolhida: true }));
    expect(recolhido.querySelector('aside')!.classList).toContain('md:w-[72px]');
  });

  it('gaveta fechada sai da ordem do teclado no celular', async () => {
    const fechada = (await desenhar(menu())).querySelector('aside')!;
    expect(fechada.classList).toContain('invisible');
    expect(fechada.classList).toContain('md:visible');
    desmontar();
    const aberta = (await desenhar(menu({ gavetaAberta: true }))).querySelector('aside')!;
    expect(aberta.classList).not.toContain('invisible');
    expect(aberta.contains(document.activeElement)).toBe(true);
  });

  it('Escape fecha a gaveta', async () => {
    const aoFecharGaveta = vi.fn();
    await desenhar(menu({ gavetaAberta: true, aoFecharGaveta }));
    await teclar('Escape');
    expect(aoFecharGaveta).toHaveBeenCalledTimes(1);
  });

  it('no celular, a gaveta tem botão de fechar', async () => {
    const aoFecharGaveta = vi.fn();
    const caixa = await desenhar(menu({ gavetaAberta: true, aoFecharGaveta }));
    const fechar = caixa.querySelector('aside button[aria-label="Fechar menu"]')!;
    expect(fechar.classList).toContain('md:hidden');
    await clicar(fechar);
    expect(aoFecharGaveta).toHaveBeenCalledTimes(1);
  });

  it('recolhido, cada link mantém o nome', async () => {
    const caixa = await desenhar(menu({ recolhida: true }));
    const nomes = [...caixa.querySelectorAll('nav a')].map((a) => a.textContent);
    expect(nomes).toHaveLength(7);
    expect(nomes.every(Boolean)).toBe(true);
  });

  it('mostra a versão', async () => {
    expect((await desenhar(menu())).textContent).toMatch(/ControlHS \d+\.\d+\.\d+/);
  });
});

describe('topo', () => {
  const abrirMenu = async (caixa: Element) => {
    const botao = caixa.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;
    await clicar(botao);
    return botao;
  };

  it('mede 64px e corta nome comprido', async () => {
    const nome = 'n'.repeat(80);
    const caixa = await desenhar(topo, nome);
    expect(caixa.querySelector('header')!.classList).toContain('h-16');
    const p = [...caixa.querySelectorAll('p')].find((e) => e.textContent === nome)!;
    expect(p.classList).toContain('truncate');
    expect(p.parentElement!.className).toMatch(/max-w-/);
  });

  it('troca o tema', async () => {
    const caixa = await desenhar(topo);
    await abrirMenu(caixa);
    await clicar(caixa.querySelector('input[type="checkbox"]')!);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('theme')).toBe('dark');
  });

  it('sai e vai para o login', async () => {
    const caixa = await desenhar(topo);
    await abrirMenu(caixa);
    const sair = [...caixa.querySelectorAll('button')].find((b) => b.textContent === 'Sair')!;
    await clicar(sair);
    expect(logout).toHaveBeenCalledTimes(1);
    expect(caixa.textContent).toContain('tela de login');
  });

  it('Escape fecha o menu e devolve o foco', async () => {
    const caixa = await desenhar(topo);
    const botao = await abrirMenu(caixa);
    expect(caixa.textContent).toContain('Sair');
    await teclar('Escape');
    expect(caixa.textContent).not.toContain('Sair');
    expect(document.activeElement).toBe(botao);
  });
});
