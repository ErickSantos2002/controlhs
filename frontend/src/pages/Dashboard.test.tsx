import { act } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { assentar, montar } from '../test/montar';
import { clicar, digitar, escolher, temBotao, texto } from '../test/tela';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () =>
  Object.fromEntries(
    [
      'listPatrimonios',
      'listCategorias',
      'listSetores',
      'listUsuarios',
      'listTransferencias',
      'listBaixas',
      'aprovarBaixa',
      'createLog',
    ].map((n) => [n, vi.fn()]),
  ),
);

import { BaixasProvider } from '../context/BaixasContext';
import { PatrimoniosProvider } from '../context/PatrimoniosContext';
import { TransferenciasProvider } from '../context/TransferenciasContext';
import * as controlapi from '../services/controlapi';
import Baixas from './Baixas';
import Dashboard from './Dashboard';
import Transferencias from './Transferencias';

const api = vi.mocked(controlapi) as unknown as Record<string, ReturnType<typeof vi.fn>>;

const bem = (id: number, resto = {}) => ({
  id,
  nome: `Bem ${id}`,
  status: 'ativo',
  categoria_id: 1,
  setor_id: 1,
  responsavel_id: 1,
  valor_aquisicao: 1000,
  valor_atual: 600,
  data_aquisicao: '2025-01-10',
  ...resto,
});
const BENS = [
  bem(1, { valor_aquisicao: 2000000, valor_atual: 1500000 }),
  bem(2, { categoria_id: 2, setor_id: 2, responsavel_id: 2 }),
  bem(3, { setor_id: 2, status: 'manutencao' }),
];
const pedido = (id: number, resto = {}) => ({
  id,
  patrimonio_id: 1,
  setor_origem_id: 1,
  setor_destino_id: id % 2 ? 2 : 1,
  responsavel_origem_id: 1,
  responsavel_destino_id: 2,
  efetivada: false,
  motivo: 'Mudança',
  data_transferencia: '2026-03-10T12:00:00Z',
  ...resto,
});
const PEDIDOS = [...Array.from({ length: 12 }, (_, i) => pedido(i + 1)), pedido(13, { aprovado_por: 1 })];

let desmontar = () => {};
let local: ReturnType<typeof useLocation>;
let ir: ReturnType<typeof useNavigate>;
function Espia() {
  local = useLocation();
  ir = useNavigate();
  return null;
}
async function abrir(role = 'Administrador', id = 3, busca = '') {
  localStorage.setItem('id', String(id));
  localStorage.setItem('role', role);
  localStorage.setItem('setor_id', '2');
  const auth = { token: 't', user: { id, role, username: 'caio' } } as React.ContextType<
    typeof AuthContext
  >;
  desmontar = (
    await montar(
      <AuthContext.Provider value={auth}>
        <PatrimoniosProvider>
          <TransferenciasProvider>
            <BaixasProvider>
              <MemoryRouter initialEntries={[`/dashboard${busca}`]}>
                <Espia />
                <Routes>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/transferencias" element={<Transferencias />} />
                  <Route path="/baixas" element={<Baixas />} />
                </Routes>
              </MemoryRouter>
            </BaixasProvider>
          </TransferenciasProvider>
        </PatrimoniosProvider>
      </AuthContext.Provider>,
    )
  ).desmontar;
}
const secao = (titulo: string) =>
  [...document.querySelectorAll('section')]
    .find((s) => s.querySelector('h2')?.textContent === titulo)
    ?.textContent?.replace(/\s/g, ' ') ?? '';
const numeros = () =>
  document.querySelector('[aria-label="Números"]')!.textContent!.replace(/\s/g, ' ');
const link = (parte: string) =>
  [...document.querySelectorAll('a')].find((a) => a.textContent!.includes(parte))!;

beforeEach(() => {
  vi.clearAllMocks();
  for (const f of Object.values(api)) f.mockReset().mockResolvedValue([]);
  api.listPatrimonios.mockResolvedValue(BENS);
  api.listCategorias.mockResolvedValue([
    { id: 1, nome: 'Informática' },
    { id: 2, nome: 'Móveis' },
  ]);
  api.listSetores.mockResolvedValue([
    { id: 1, nome: 'Oficina' },
    { id: 2, nome: 'Escritório' },
  ]);
  api.listUsuarios.mockResolvedValue([
    { id: 1, username: 'ana', setor_id: 1 },
    { id: 2, username: 'beto', setor_id: 2 },
    { id: 3, username: 'caio', setor_id: 2 },
  ]);
  api.listTransferencias.mockResolvedValue(PEDIDOS);
  api.listBaixas.mockResolvedValue([{ id: 1, patrimonio_id: 2, tipo: 'perda', motivo: 'Sumiu' }]);
});
afterEach(() => {
  desmontar();
  localStorage.clear();
});

describe('Dashboard', () => {
  it('mostra os quatro números e os quatro gráficos, com cada valor em texto', async () => {
    await abrir();
    expect(texto()).toContain('Olá, caio.');
    expect(numeros()).toContain('Total de bens3');
    expect(numeros()).toContain('R$ 1,5 miR$ 1.501.200,00');
    expect(numeros()).toContain('R$ 500,8 milR$ 500.800,00');
    expect(numeros()).toContain('Bens ativos21 em manutenção');
    expect(secao('Valor por categoria')).toContain('InformáticaR$ 1.500.600,00MóveisR$ 600,00');
    expect(secao('Bens por setor')).toContain('Escritório2Oficina1');
    expect(secao('Depreciação por categoria')).toContain('InformáticaR$ 500.400,00');
    expect(secao('Maiores valores por responsável')).toContain('anaR$ 1.500.600,00betoR$ 600,00');
  });

  it('filtrar recorta números e gráficos, vai para o endereço e não muda as pendências', async () => {
    await abrir();
    const antes = secao('Pendências');
    await escolher('Status', 'Em manutenção');
    expect(local.search).toBe('?status=manutencao');
    expect(numeros()).toContain('Total de bens1');
    expect(secao('Bens por setor')).not.toContain('Oficina');
    expect(secao('Pendências')).toBe(antes);
  });

  it('gestor também começa vendo tudo, e Limpar volta a isso', async () => {
    await abrir('Gestor', 3, '?setor=1');
    expect(numeros()).toContain('Total de bens1');
    await clicar('Limpar');
    expect(numeros()).toContain('Total de bens3');
    expect(temBotao('Limpar')).toBe(false);
  });

  it.each([
    ['Administrador', 3, 'aguardando aprovação', 12],
    ['Gestor', 3, 'aguardando aprovação', 6],
    ['Usuário', 2, 'suas aguardando aprovação', 12],
  ])('%s: a pendência abre a lista com a mesma quantidade', async (role, id, parte, quantos) => {
    await abrir(role, id);
    expect(link(parte).textContent).toContain(`${quantos} transferências`);
    await clicar(link(parte));
    expect(local.pathname).toBe('/transferencias');
    expect(texto()).toContain(`de ${quantos}`);
  });

  it('sem nada para a pessoa, diz Nenhuma pendência.', async () => {
    await abrir('Gerente', 3);
    expect(secao('Pendências')).toContain('Nenhuma pendência.');
  });

  it('transferências fora do ar: avisa ali, e os números continuam', async () => {
    api.listTransferencias.mockRejectedValue({ response: { data: { detail: 'Fora do ar.' } } });
    await abrir();
    expect(numeros()).toContain('Total de bens3');
    expect(secao('Pendências')).toContain('Fora do ar.');
    expect(secao('Pendências')).not.toContain('Nenhuma pendência');
    api.listTransferencias.mockResolvedValue(PEDIDOS);
    await clicar('Tentar novamente');
    expect(secao('Pendências')).toContain('12 transferências');
  });

  it('baixas fora do ar não atrapalham quem não decide baixa', async () => {
    api.listBaixas.mockRejectedValue(new Error('x'));
    await abrir('Gestor');
    expect(secao('Pendências')).toContain('6 transferências');
  });

  it('aprovar uma baixa e voltar: a pendência some e os ativos diminuem', async () => {
    await abrir();
    await clicar(link('1 baixa'));
    const aprovada = { id: 1, patrimonio_id: 2, tipo: 'perda', motivo: 'Sumiu', aprovado_por: 3 };
    api.aprovarBaixa.mockResolvedValue(aprovada);
    api.listBaixas.mockResolvedValue([aprovada]);
    api.listPatrimonios.mockResolvedValue([BENS[0], { ...BENS[1], status: 'baixado' }, BENS[2]]);
    await clicar('Aprovar baixa #1');
    await clicar('Aprovar');
    await act(async () => ir('/dashboard'));
    await assentar();
    expect(secao('Pendências')).not.toContain('baixa');
    expect(numeros()).toContain('Bens ativos11 em manutenção, 1 baixado');
  });

  it('ao entrar de novo, busca por trás', async () => {
    await abrir();
    await act(async () => ir('/baixas'));
    await assentar();
    const antes = api.listTransferencias.mock.calls.length;
    await act(async () => ir('/dashboard'));
    await assentar();
    expect(api.listTransferencias.mock.calls.length).toBe(antes + 1);
  });

  it('erro nos bens oferece tentar de novo', async () => {
    api.listPatrimonios.mockRejectedValue({ response: { data: { detail: 'Fora do ar.' } } });
    await abrir();
    // Um aviso só: sem os bens, nada abaixo aparece.
    expect(texto().split('Fora do ar.')).toHaveLength(2);
    api.listPatrimonios.mockResolvedValue(BENS);
    await clicar('Tentar novamente');
    expect(numeros()).toContain('Total de bens3');
  });

  it('filtro sem resultado diz isso', async () => {
    await abrir();
    await digitar('Buscar por ID, nome, descrição ou série', 'nada disso');
    await act(async () => new Promise((r) => setTimeout(r, 350)));
    expect(texto()).toContain('Nenhum bem para mostrar com esses filtros.');
  });

  it('nome longo quebra a linha', async () => {
    const nome = 'x'.repeat(120);
    api.listSetores.mockResolvedValue([{ id: 1, nome }]);
    await abrir();
    const lugar = [...document.querySelectorAll('section li span')].find((s) => s.textContent === nome)!;
    expect(lugar.className).toContain('break-words');
    expect(lugar.className).toContain('min-w-0');
    // Sem coluna declarada, a grade cresce com a palavra e a página rola de lado no celular.
    expect(lugar.closest('.grid')!.className).toContain('grid-cols-1');
  });

  it('não repete a tabela de Patrimônios', async () => {
    await abrir();
    expect(document.querySelector('table')).toBeNull();
    expect(temBotao('Exportar')).toBe(false);
  });
});
