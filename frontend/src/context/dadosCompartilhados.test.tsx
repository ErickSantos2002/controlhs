import { act, useState } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { AuthContext } from './AuthContext';
import { assentar, montar } from '../test/montar';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () =>
  Object.fromEntries(
    [
      'listPatrimonios',
      'createPatrimonio',
      'updatePatrimonio',
      'deletePatrimonio',
      'listCategorias',
      'listSetores',
      'listUsuarios',
      'listTransferencias',
      'createTransferencia',
      'deleteTransferencia',
      'aprovarTransferencia',
      'rejeitarTransferencia',
      'efetivarTransferencia',
      'listBaixas',
      'createBaixa',
      'aprovarBaixa',
      'rejeitarBaixa',
      'createLog',
    ].map((n) => [n, vi.fn()]),
  ),
);

import * as controlapi from '../services/controlapi';
import { BaixasProvider, useBaixas } from './BaixasContext';
import { PatrimoniosProvider, usePatrimonios } from './PatrimoniosContext';
import { TransferenciasProvider, useTransferencias } from './TransferenciasContext';

const api = vi.mocked(controlapi) as unknown as Record<string, ReturnType<typeof vi.fn>>;
let bens: ReturnType<typeof usePatrimonios>;
let transf: ReturnType<typeof useTransferencias>;
let baixas: ReturnType<typeof useBaixas>;
let desmontar = () => {};

interface Quem {
  id: number;
  role: string;
  setor?: string;
}
let mudar: (q: Quem | null) => void;

function Sonda() {
  bens = usePatrimonios();
  transf = useTransferencias();
  baixas = useBaixas();
  return null;
}
const gravarSessao = (q: Quem | null) => {
  localStorage.clear();
  if (!q) return;
  localStorage.setItem('id', String(q.id));
  localStorage.setItem('role', q.role);
  localStorage.setItem('setor_id', q.setor ?? '');
};
async function abrir(inicial: Quem | null) {
  gravarSessao(inicial);
  function Raiz() {
    const [quem, setQuem] = useState(inicial);
    mudar = setQuem;
    const auth = {
      token: quem ? `t${quem.id}` : null,
      user: quem && { id: quem.id, role: quem.role, username: 'x' },
    } as React.ContextType<typeof AuthContext>;
    return (
      <AuthContext.Provider value={auth}>
        <PatrimoniosProvider>
          <TransferenciasProvider>
            <BaixasProvider>
              <Sonda />
            </BaixasProvider>
          </TransferenciasProvider>
        </PatrimoniosProvider>
      </AuthContext.Provider>
    );
  }
  desmontar = (await montar(<Raiz />)).desmontar;
}
async function virar(q: Quem | null) {
  gravarSessao(q);
  await act(async () => mudar(q));
  await assentar();
}

const LISTAS = [
  'listPatrimonios',
  'listCategorias',
  'listSetores',
  'listUsuarios',
  'listTransferencias',
  'listBaixas',
];
const admin = { id: 1, role: 'Administrador' };
const gestor = { id: 3, role: 'Gestor', setor: '2' };
const bem = { id: 1, nome: 'Mesa', setor_id: 1, status: 'ativo' };
const transferencia = {
  id: 5,
  patrimonio_id: 1,
  setor_origem_id: 1,
  setor_destino_id: 2,
  aprovado_por: 1,
  efetivada: false,
};
const baixa = { id: 8, patrimonio_id: 1, tipo: 'perda', motivo: 'x' };

beforeEach(() => {
  vi.resetAllMocks();
  for (const l of LISTAS) api[l].mockResolvedValue([]);
  api.listPatrimonios.mockResolvedValue([bem]);
  api.listTransferencias.mockResolvedValue([transferencia]);
  api.listBaixas.mockResolvedValue([baixa]);
});
afterEach(() => {
  desmontar();
  localStorage.clear();
});

describe('dados compartilhados', () => {
  it('uma entrada pede cada lista uma vez', async () => {
    await abrir(admin);
    for (const l of LISTAS) expect(api[l], l).toHaveBeenCalledTimes(1);
    expect(transf.patrimonios).toEqual([bem]);
    expect(baixas.patrimonios).toEqual([bem]);
    expect([bens.loading, transf.loading, baixas.loading]).toEqual([false, false, false]);
  });

  it('nenhuma chamada sem token', async () => {
    await abrir(null);
    await act(async () => {
      await bens.atualizar();
      await transf.refreshData();
      await baixas.refreshData();
    });
    for (const l of LISTAS) expect(api[l], l).not.toHaveBeenCalled();
  });

  it('entrar depois de montado aplica o filtro do perfil', async () => {
    await abrir(null);
    await virar(gestor);
    expect(transf.filtros.setor).toBe('2');
    await virar(null);
    await virar({ id: 4, role: 'Usuário' });
    expect(transf.filtros).toMatchObject({ setor: 'todos', responsavel: '4' });
    expect(baixas.filtros.solicitante).toBe('4');
  });

  it('sair e entrar com outra pessoa não herda filtro nem dado', async () => {
    await abrir(gestor);
    act(() => transf.setFiltros((f) => ({ ...f, status: 'pendente' })));
    await virar(null);
    expect(bens.patrimonios).toEqual([]);
    expect(transf.transferencias).toEqual([]);
    expect(baixas.baixas).toEqual([]);
    await virar(admin);
    expect(transf.filtros).toMatchObject({ setor: 'todos', status: 'todos' });
  });

  it('restaurar volta ao padrão do perfil', async () => {
    await abrir(gestor);
    act(() => transf.setFiltros((f) => ({ ...f, setor: 'todos', status: 'pendente' })));
    act(() => transf.restaurarFiltros());
    expect(transf.filtros).toMatchObject({ setor: '2', status: 'todos' });
  });

  it('efetivar transferência muda o bem em Patrimônios', async () => {
    await abrir(admin);
    api.efetivarTransferencia.mockResolvedValue({ ...transferencia, efetivada: true });
    api.listPatrimonios.mockResolvedValue([{ ...bem, setor_id: 2 }]);
    await act(() => transf.efetivarTransferencia(5));
    expect(bens.patrimonios[0].setor_id).toBe(2);
    expect(transf.transferencias[0].efetivada).toBe(true);
  });

  it('aprovar baixa mostra o bem baixado, sem regravar o bem', async () => {
    await abrir(admin);
    api.aprovarBaixa.mockResolvedValue({ ...baixa, aprovado_por: 1 });
    api.listPatrimonios.mockResolvedValue([{ ...bem, status: 'baixado' }]);
    await act(() => baixas.aprovarBaixa(8));
    expect(bens.patrimonios[0].status).toBe('baixado');
    expect(baixas.baixas[0].aprovado_por).toBe(1);
    expect(api.updatePatrimonio).not.toHaveBeenCalled();
  });

  it('gravar bem devolve o bem e atualiza as outras telas', async () => {
    await abrir(admin);
    api.updatePatrimonio.mockResolvedValue({ ...bem, nome: 'Mesa nova' });
    api.createPatrimonio.mockResolvedValue({ ...bem, id: 2, nome: 'Outra' });
    let r: unknown;
    await act(async () => void (r = await bens.updatePatrimonio(1, { nome: 'Mesa nova' })));
    expect(r).toMatchObject({ nome: 'Mesa nova' });
    await act(async () => void (r = await bens.createPatrimonio({ nome: 'Outra' })));
    expect(r).toMatchObject({ id: 2 });
    expect(transf.patrimonios.map((p) => p.nome)).toEqual(['Mesa nova', 'Outra']);
  });

  it('falha ao gravar lança e não troca a tela por erro', async () => {
    await abrir(admin);
    for (const n of ['updatePatrimonio', 'efetivarTransferencia', 'aprovarBaixa'])
      api[n].mockRejectedValue(new Error('não'));
    await expect(bens.updatePatrimonio(1, {})).rejects.toThrow('não');
    await expect(transf.efetivarTransferencia(5)).rejects.toThrow('não');
    await expect(baixas.aprovarBaixa(8)).rejects.toThrow('não');
    await assentar();
    expect([bens.error, transf.error, baixas.error]).toEqual([null, null, null]);
    expect(bens.patrimonios).toEqual([bem]);
  });

  it('gravou, mas o registro no log falhou: não diz que deu errado', async () => {
    await abrir(admin);
    api.createLog.mockRejectedValue(new Error('caiu'));
    api.createBaixa.mockResolvedValue({ id: 9, patrimonio_id: 1 });
    api.createTransferencia.mockResolvedValue({ ...transferencia, id: 10 });
    await act(async () => {
      await baixas.createBaixa({ patrimonio_id: 1, tipo: 'perda', motivo: 'x' } as never);
      await transf.createTransferencia({ patrimonio_id: 1 } as never);
    });
    expect(baixas.baixas.map((b) => b.id)).toContain(9);
    expect(transf.transferencias.map((t) => t.id)).toContain(10);
  });

  it.each([
    ['Administrador', true],
    ['Gerente', false],
    ['Gestor', false],
    ['Usuário', false],
  ])('%s aprova baixa: %s', async (role, pode) => {
    await abrir({ id: 1, role });
    expect(baixas.podeAprovar(baixa as never)).toBe(pode);
  });
});
