import { act } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';
import { assentar, montar } from '../test/montar';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

import { useCarga } from './useCarga';

type Pedido = { resolver: (v: string[]) => void; recusar: (e: unknown) => void };
let pedidos: Pedido[] = [];
const buscar = vi.fn(
  () => new Promise<string[]>((resolver, recusar) => pedidos.push({ resolver, recusar })),
);
const VAZIO: string[] = [];

let c: ReturnType<typeof useCarga<string[]>>;
let trocarToken: (t: string | null) => Promise<void>;
let desmontar = () => {};

function Sonda() {
  c = useCarga(buscar, VAZIO);
  return null;
}
async function abrir(inicial: string | null) {
  const { useState } = await import('react');
  let mudar!: (t: string | null) => void;
  function Raiz() {
    const [token, setToken] = useState(inicial);
    mudar = setToken;
    return (
      <AuthContext.Provider value={{ token } as React.ContextType<typeof AuthContext>}>
        <Sonda />
      </AuthContext.Provider>
    );
  }
  trocarToken = (t) => act(async () => mudar(t));
  desmontar = (await montar(<Raiz />)).desmontar;
}
const responder = async (i: number, v: string[]) => {
  await act(async () => pedidos[i].resolver(v));
  await assentar();
};

beforeEach(() => {
  pedidos = [];
  buscar.mockClear();
  vi.mocked(toast.error).mockClear();
});
afterEach(() => desmontar());

describe('useCarga', () => {
  it('sem token não busca; ao ganhar, busca uma vez', async () => {
    await abrir(null);
    await act(() => c.atualizar());
    await act(() => c.recarregar());
    expect(buscar).not.toHaveBeenCalled();
    await trocarToken('a');
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(c.carregando).toBe(true);
    await responder(0, ['x']);
    expect(c).toMatchObject({ dados: ['x'], carregando: false, atualizando: false, erro: null });
  });

  it('trocar de token esvazia e busca de novo; sair esvazia', async () => {
    await abrir('a');
    await responder(0, ['da a']);
    await trocarToken('b');
    expect(c.dados).toEqual([]);
    expect(c.carregando).toBe(true);
    await responder(1, ['da b']);
    expect(c.dados).toEqual(['da b']);
    await trocarToken(null);
    expect(c.dados).toEqual([]);
  });

  it('resposta de antes da troca é descartada', async () => {
    await abrir('a');
    await trocarToken(null);
    await trocarToken('b');
    await responder(1, ['da b']);
    await responder(0, ['da a']);
    expect(c.dados).toEqual(['da b']);
  });

  it('falha de antes da troca também', async () => {
    await abrir('a');
    await trocarToken('b');
    await act(async () => pedidos[0].recusar(new Error()));
    expect(c.erro).toBeNull();
  });

  it('atualizar com dado na tela não volta ao carregando', async () => {
    await abrir('a');
    await responder(0, ['x']);
    act(() => void c.atualizar());
    expect(c).toMatchObject({ dados: ['x'], carregando: false, atualizando: true });
    await responder(1, ['y']);
    expect(c).toMatchObject({ dados: ['y'], atualizando: false });
  });

  it('atualizar aproveita a carga em andamento; recarregar começa outra', async () => {
    await abrir('a');
    act(() => {
      void c.atualizar();
      void c.atualizar();
    });
    expect(buscar).toHaveBeenCalledTimes(1);
    act(() => void c.recarregar());
    expect(buscar).toHaveBeenCalledTimes(2);
    await responder(1, ['nova']);
    await responder(0, ['velha']);
    expect(c.dados).toEqual(['nova']);
  });

  it('falha sem dado vira erro, e tentar de novo limpa', async () => {
    await abrir('a');
    await act(async () => pedidos[0].recusar({ response: { data: { detail: 'Caiu' } } }));
    expect(c).toMatchObject({ erro: 'Caiu', carregando: false });
    act(() => void c.atualizar());
    expect(c).toMatchObject({ erro: null, carregando: true });
  });

  it('falha com dado na tela preserva o dado e avisa', async () => {
    await abrir('a');
    await responder(0, ['x']);
    act(() => void c.atualizar());
    await act(async () => pedidos[1].recusar(new Error()));
    expect(c).toMatchObject({ dados: ['x'], erro: null, atualizando: false });
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it('gravação durante a carga não é desfeita pela resposta velha', async () => {
    await abrir('a');
    await responder(0, ['x']);
    act(() => void c.atualizar());
    act(() => c.aplicar((d) => [...d, 'novo']));
    expect(c.dados).toEqual(['x', 'novo']);
    await responder(1, ['x']);
    expect(c.dados).toEqual(['x', 'novo']);
    await responder(2, ['x', 'novo']);
    expect(c.dados).toEqual(['x', 'novo']);
  });

  it('gravação sem carga em andamento não busca de novo', async () => {
    await abrir('a');
    await responder(0, ['x']);
    act(() => c.aplicar(() => ['y']));
    expect(buscar).toHaveBeenCalledTimes(1);
  });
});
