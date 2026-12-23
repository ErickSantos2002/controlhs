import { act } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import { assentar, montar } from '../test/montar';
import { clicar, digitar, temBotao, texto } from '../test/tela';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () => ({ getPatrimonio: vi.fn() }));
vi.mock('../lib/etiqueta', () => ({ baixarEtiqueta: vi.fn() }));
vi.mock('../components/AnexosSection', () => ({
  AnexosSection: ({ patrimonioId }: { patrimonioId: number }) => <p>anexos do bem {patrimonioId}</p>,
}));
vi.mock('../components/patrimonios/HistoricoDoBem', () => ({
  HistoricoDoBem: ({ bemId }: { bemId: number }) => <p>historico do bem {bemId}</p>,
}));
let role = 'Administrador';
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 1, role } }) }));
let patrimonios: Patrimonio[] = [];
const updatePatrimonio = vi.fn();
const deletePatrimonio = vi.fn();
vi.mock('../context/PatrimoniosContext', () => ({
  usePatrimonios: () => ({
    patrimonios,
    categorias: [{ id: 1, nome: 'Móveis' }],
    setores: [{ id: 2, nome: 'Oficina' }],
    usuarios: [{ id: 3, username: 'beto' }],
    updatePatrimonio,
    deletePatrimonio,
  }),
}));
const atualizarT = vi.fn();
const atualizarB = vi.fn();
vi.mock('../context/TransferenciasContext', () => ({
  useTransferencias: () => ({ transferencias: [], refreshData: vi.fn(), atualizar: atualizarT }),
}));
vi.mock('../context/BaixasContext', () => ({
  useBaixas: () => ({ refreshData: vi.fn(), atualizar: atualizarB }),
}));

import toast from 'react-hot-toast';
import { baixarEtiqueta } from '../lib/etiqueta';
import { getPatrimonio } from '../services/controlapi';
import type { Patrimonio } from '../types/patrimonios.types';
import PatrimonioPagina from './PatrimonioPagina';

const buscar = vi.mocked(getPatrimonio);
const bem = (id: number, nome: string, extra: Partial<Patrimonio> = {}): Patrimonio => ({
  id,
  nome,
  categoria_id: 1,
  setor_id: 2,
  responsavel_id: 3,
  data_aquisicao: '2024-01-10',
  valor_aquisicao: 200,
  valor_atual: 150,
  status: 'ativo',
  ...extra,
});
const erroHttp = (status: number) => Object.assign(new Error(), { response: { status } });

let desmontar = () => {};
let ir: NavigateFunction;
let local = '';
function Espia() {
  ir = useNavigate();
  const l = useLocation();
  local = l.pathname + l.search;
  return null;
}
async function abrir(endereco: string, state?: unknown) {
  const [pathname, search = ''] = endereco.split('?');
  desmontar = (
    await montar(
      <MemoryRouter initialEntries={[{ pathname, search: search && `?${search}`, state }]}>
        <Espia />
        <Routes>
          <Route path="/patrimonios" element={<p>a lista</p>} />
          <Route path="/patrimonios/:id" element={<PatrimonioPagina />} />
        </Routes>
      </MemoryRouter>,
    )
  ).desmontar;
}

beforeEach(() => {
  vi.resetAllMocks();
  role = 'Administrador';
  patrimonios = [];
  vi.mocked(baixarEtiqueta).mockResolvedValue(undefined);
  buscar.mockImplementation(async (id) => bem(id, `Bem ${id}`));
});
afterEach(() => desmontar());

describe('página do patrimônio', () => {
  it('abre por link, sem passar pela lista, com os dados do bem', async () => {
    await abrir('/patrimonios/1');
    for (const t of ['Bem 1', '#0001', 'Ativo', 'Móveis', 'Oficina', 'beto', '10/01/2024', '25,0%'])
      expect(texto()).toContain(t);
    expect(texto()).toMatch(/R\$\s200,00/);
    expect(texto()).toMatch(/R\$\s50,00/);
    expect(atualizarT).toHaveBeenCalled();
    expect(atualizarB).toHaveBeenCalled();
  });

  it('sem valor de aquisição não inventa percentual', async () => {
    buscar.mockResolvedValue(bem(1, 'Mesa', { valor_aquisicao: 0, valor_atual: 0 }));
    await abrir('/patrimonios/1');
    expect(texto()).not.toContain('NaN');
    expect(texto()).not.toContain('%');
  });

  it('com o bem já na lista, mostra na hora e confirma na API', async () => {
    patrimonios = [bem(1, 'Da lista')];
    let soltar!: (b: Patrimonio) => void;
    buscar.mockReturnValue(new Promise((r) => (soltar = r)));
    await abrir('/patrimonios/1');
    expect(texto()).toContain('Da lista');
    await act(async () => soltar(bem(1, 'Da API')));
    expect(texto()).toContain('Da API');
  });

  it('bem que não existe diz isso, mesmo se ainda estiver na lista', async () => {
    patrimonios = [bem(9, 'Apagado')];
    buscar.mockRejectedValue(erroHttp(404));
    await abrir('/patrimonios/9');
    expect(texto()).toContain('Patrimônio não encontrado');
    await clicar('Ver patrimônios');
    expect(texto()).toContain('a lista');
  });

  it.each(['abc', '0', '1.5', '-1'])('/patrimonios/%s não chama a API', async (id) => {
    await abrir(`/patrimonios/${id}`);
    expect(texto()).toContain('Patrimônio não encontrado');
    expect(buscar).not.toHaveBeenCalled();
  });

  it('falha de rede não é "não encontrado", e dá para tentar de novo', async () => {
    buscar.mockRejectedValueOnce(new Error('Network Error'));
    await abrir('/patrimonios/1');
    expect(texto()).toContain('Não foi possível carregar o patrimônio.');
    expect(texto()).not.toContain('não encontrado');
    await clicar('Tentar novamente');
    expect(texto()).toContain('Bem 1');
  });

  it('ir de um bem para outro não mostra o anterior nem a resposta atrasada', async () => {
    const soltar: Record<number, (b: Patrimonio) => void> = {};
    buscar.mockImplementation((id) => new Promise((r) => (soltar[id] = r)));
    await abrir('/patrimonios/1');
    await act(async () => ir('/patrimonios/2'));
    await act(async () => soltar[2](bem(2, 'Bem 2')));
    await act(async () => soltar[1](bem(1, 'Bem 1')));
    expect(texto()).toContain('Bem 2');
    expect(texto()).not.toContain('Bem 1');
  });

  it.each([
    ['Administrador', true, true],
    ['Gestor', true, false],
    ['Gerente', true, false],
    ['Usuário', false, false],
  ])('ações de %s', async (perfil, editar, excluir) => {
    role = perfil;
    await abrir('/patrimonios/1');
    expect(temBotao('Etiqueta')).toBe(true);
    expect(temBotao('Editar')).toBe(editar);
    expect(temBotao('Excluir')).toBe(excluir);
  });

  it('editar atualiza a página, e a resposta que ainda vinha não desfaz', async () => {
    patrimonios = [bem(1, 'Mesa')];
    let soltar!: (b: Patrimonio) => void;
    buscar.mockReturnValue(new Promise((r) => (soltar = r)));
    updatePatrimonio.mockResolvedValue(bem(1, 'Mesa nova'));
    await abrir('/patrimonios/1');
    await clicar('Editar');
    await digitar('Nome *', 'Mesa nova');
    await clicar('Salvar');
    expect(document.querySelector('h1')!.textContent).toBe('Mesa nova');
    await act(async () => soltar(bem(1, 'Mesa')));
    expect(document.querySelector('h1')!.textContent).toBe('Mesa nova');
  });

  it('excluir volta para a lista de onde se veio', async () => {
    deletePatrimonio.mockResolvedValue(undefined);
    await abrir('/patrimonios/1', { lista: '/patrimonios?setor=2&pagina=3' });
    await clicar('Excluir');
    await clicar('Excluir patrimônio');
    expect(local).toBe('/patrimonios?setor=2&pagina=3');
  });

  it('voltar usa a lista de onde se veio, mesmo depois de trocar de aba', async () => {
    await abrir('/patrimonios/1', { lista: '/patrimonios?busca=mesa' });
    await clicar('Histórico');
    expect(local).toBe('/patrimonios/1?aba=historico');
    expect(texto()).toContain('historico do bem 1');
    await clicar('Patrimônios');
    expect(local).toBe('/patrimonios?busca=mesa');
  });

  it('o link leva à aba; aba desconhecida abre os dados', async () => {
    await abrir('/patrimonios/1?aba=anexos');
    expect(texto()).toContain('anexos do bem 1');
    desmontar();
    await abrir('/patrimonios/1?aba=xyz');
    expect(texto()).toContain('Valor de aquisição');
  });

  it('etiqueta que falha avisa o motivo', async () => {
    vi.mocked(baixarEtiqueta).mockRejectedValue(new Error('Sem logo'));
    await abrir('/patrimonios/1');
    await clicar('Etiqueta');
    await assentar();
    expect(toast.error).toHaveBeenCalledWith('Sem logo');
  });
});
