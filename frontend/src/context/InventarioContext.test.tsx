import { act, useState } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import type { InventarioCreate } from '../types/inventarios.types';
import { AuthContext } from './AuthContext';
import { assentar, montar } from '../test/montar';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () =>
  Object.fromEntries(
    ['listInventarios', 'createInventario', 'updateInventario', 'deleteInventario'].map((n) => [
      n,
      vi.fn(),
    ]),
  ),
);

// Os cadastros de verdade entram no teste da página.
vi.mock('./PatrimoniosContext', () => {
  const parado = {
    loading: false,
    atualizando: false,
    error: null,
    refreshData: async () => {},
    atualizar: async () => {},
  };
  return { usePatrimonios: () => parado };
});

import * as controlapi from '../services/controlapi';
import { InventarioProvider, useInventario } from './InventarioContext';

const api = vi.mocked(controlapi) as unknown as Record<string, ReturnType<typeof vi.fn>>;
let c: ReturnType<typeof useInventario>;
let trocarToken: (t: string | null) => Promise<void>;
let desmontar = () => {};

function Sonda() {
  c = useInventario();
  return null;
}
async function abrir(inicial: string | null) {
  let mudar!: (t: string | null) => void;
  function Raiz() {
    const [token, setToken] = useState(inicial);
    mudar = setToken;
    return (
      <AuthContext.Provider value={{ token } as React.ContextType<typeof AuthContext>}>
        <InventarioProvider>
          <Sonda />
        </InventarioProvider>
      </AuthContext.Provider>
    );
  }
  trocarToken = async (t) => {
    await act(async () => mudar(t));
    await assentar();
  };
  desmontar = (await montar(<Raiz />)).desmontar;
}
const titulos = () => c.inventarios.map((i) => i.titulo);

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset();
  api.listInventarios.mockResolvedValue([
    { id: 1, titulo: 'Um' },
    { id: 2, titulo: 'Dois' },
  ]);
});
afterEach(() => desmontar());

describe('InventarioContext', () => {
  it('sem login não busca; trocar de pessoa busca de novo', async () => {
    await abrir(null);
    expect(api.listInventarios).not.toHaveBeenCalled();
    await trocarToken('a');
    expect(titulos()).toEqual(['Um', 'Dois']);
    api.listInventarios.mockResolvedValue([{ id: 3, titulo: 'Da outra' }]);
    await trocarToken('b');
    expect(titulos()).toEqual(['Da outra']);
  });

  it('criar, editar e excluir mudam a lista na hora', async () => {
    await abrir('a');
    api.createInventario.mockResolvedValue({ id: 3, titulo: 'Três' });
    await act(async () => void (await c.createInventario({ titulo: 'Três' } as InventarioCreate)));
    expect(titulos()).toContain('Três');
    api.updateInventario.mockResolvedValue({ id: 1, titulo: 'Uno' });
    await act(() => c.updateInventario(1, { titulo: 'Uno' }));
    expect(titulos()).toContain('Uno');
    expect(titulos()).not.toContain('Um');
    await act(() => c.deleteInventario(2));
    expect(titulos()).not.toContain('Dois');
    expect(api.listInventarios).toHaveBeenCalledTimes(1);
  });

  it('gravação recusada sobe para quem chamou e não derruba a lista', async () => {
    await abrir('a');
    const recusa = new Error('não');
    api.deleteInventario.mockRejectedValue(recusa);
    let veio: unknown;
    await act(() => c.deleteInventario(1).catch((e) => void (veio = e)));
    expect(veio).toBe(recusa);
    expect(c.error).toBeNull();
    expect(titulos()).toEqual(['Um', 'Dois']);
  });
});
