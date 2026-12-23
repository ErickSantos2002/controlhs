import { act } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import toast from 'react-hot-toast';
import type { InventarioComItens, ItemInventario } from '../types/inventarios.types';
import { assentar, montar } from '../test/montar';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () => ({
  getInventario: vi.fn(),
  atualizarItemInventario: vi.fn(),
  finalizarInventario: vi.fn(),
  cancelarInventario: vi.fn(),
}));

import * as controlapi from '../services/controlapi';
import { useConferencia } from './useConferencia';

const api = vi.mocked(controlapi);
type Conferencia = ReturnType<typeof useConferencia>;
let c: Conferencia;
let desmontar = () => {};

const item = (id: number, nome: string, resto: Partial<ItemInventario> = {}): ItemInventario => ({
  id: id + 1000,
  inventario_id: 1,
  patrimonio_id: id,
  situacao: 'pendente',
  observacoes: null,
  conferido_por: null,
  data_conferencia: null,
  criado_em: '',
  atualizado_em: '',
  patrimonio: { id, nome },
  ...resto,
});
const inventario = (id = 1): InventarioComItens => ({
  id,
  titulo: `Sessão ${id}`,
  tipo: 'geral',
  status: 'em_andamento',
  data_inicio: '',
  criado_em: '',
  atualizado_em: '',
  itens: [item(12, 'Mesa', { observacoes: 'risco' }), item(30, 'Notebook')],
});
const erroDaApi = (detail?: string) => ({ response: { status: 400, data: { detail } } });
const doItem = (id: number) => c.inventario!.itens.find((i) => i.patrimonio_id === id)!;

/** Promessa que o teste resolve quando quiser. */
function adiada<T = unknown>() {
  let resolver!: (v: T) => void;
  let recusar!: (e: unknown) => void;
  const promessa = new Promise<T>((s, n) => ((resolver = s), (recusar = n)));
  return { promessa, resolver, recusar };
}

function Sonda({ id }: { id: number }) {
  c = useConferencia(id);
  return null;
}
async function abrir(id = 1) {
  const r = await montar(<Sonda id={id} />);
  desmontar = r.desmontar;
}

beforeEach(() => {
  vi.resetAllMocks();
  api.getInventario.mockImplementation(async (id: number) => inventario(id));
});
afterEach(() => desmontar());

describe('marcar', () => {
  it('muda a tela antes da resposta e envia só a situação', async () => {
    const resposta = adiada();
    api.atualizarItemInventario.mockReturnValue(resposta.promessa);
    await abrir();
    let r!: Promise<boolean>;
    await act(async () => void (r = c.marcar(1012, 'encontrado')));

    expect(doItem(12).situacao).toBe('encontrado');
    expect(c.numeros).toMatchObject({ encontrados: 1, pendentes: 1 });
    expect(c.gravando.has(1012)).toBe(true);
    expect(api.atualizarItemInventario).toHaveBeenCalledWith(1, 1012, { situacao: 'encontrado' });

    await act(async () => {
      resposta.resolver({ ...doItem(12), patrimonio: null, conferido_por: 7, data_conferencia: 'D' });
      expect(await r).toBe(true);
    });
    expect(doItem(12)).toMatchObject({
      conferido_por: 7,
      data_conferencia: 'D',
      observacoes: 'risco',
      patrimonio: { nome: 'Mesa' },
    });
    expect(c.gravando.size).toBe(0);
  });

  it('se falhar, só aquele item volta, e o aviso diz qual e por quê', async () => {
    const primeira = adiada();
    api.atualizarItemInventario.mockReturnValueOnce(primeira.promessa);
    api.atualizarItemInventario.mockResolvedValueOnce(item(30, 'Notebook', { situacao: 'conferido' }));
    await abrir();
    const antes = doItem(12);
    let r!: Promise<boolean>;
    await act(async () => void (r = c.marcar(1012, 'encontrado')));
    await act(async () => void (await c.marcar(1030, 'conferido')));
    await act(async () => {
      primeira.recusar(erroDaApi('Só em andamento'));
      expect(await r).toBe(false);
    });

    expect(doItem(12)).toEqual(antes);
    expect(doItem(30).situacao).toBe('conferido');
    expect(c.numeros).toMatchObject({ encontrados: 0, conferidos: 1, pendentes: 1 });
    expect([...c.falhas]).toEqual([[1012, { situacao: 'encontrado' }]]);
    expect(toast.error).toHaveBeenCalledWith('Não gravou: #0012 Mesa. Só em andamento', {
      duration: 8000,
    });

    api.atualizarItemInventario.mockResolvedValueOnce(item(12, 'Mesa', { situacao: 'encontrado' }));
    await act(async () => void (await c.marcar(1012, 'encontrado')));
    expect(c.falhas.size).toBe(0);
  });

  it('a mesma situação não grava de novo, nem dois toques juntos', async () => {
    api.atualizarItemInventario.mockReturnValue(adiada().promessa);
    await abrir();
    expect(await c.marcar(1012, 'pendente')).toBe(true);
    expect(api.atualizarItemInventario).not.toHaveBeenCalled();

    await act(async () => {
      void c.marcar(1012, 'encontrado');
      expect(await c.marcar(1012, 'conferido')).toBe(false);
    });
    expect(api.atualizarItemInventario).toHaveBeenCalledTimes(1);
  });

  it('a falha só sai quando o mesmo campo grava', async () => {
    await abrir();
    api.atualizarItemInventario.mockRejectedValueOnce(new Error('rede'));
    await act(async () => void (await c.marcar(1012, 'divergencia')));
    api.atualizarItemInventario.mockResolvedValueOnce(item(12, 'Mesa', { observacoes: 'x' }));
    await act(async () => void (await c.salvarObservacao(1012, 'x')));
    expect(c.falhas.get(1012)).toEqual({ situacao: 'divergencia' });
  });

  it('depois de uma falha, a situação que a tela mostra é gravada de novo', async () => {
    // A resposta pode ter se perdido depois de o servidor gravar.
    await abrir();
    api.atualizarItemInventario.mockRejectedValueOnce(new Error('rede'));
    await act(async () => void (await c.marcar(1012, 'encontrado')));
    api.atualizarItemInventario.mockResolvedValueOnce(item(12, 'Mesa'));
    await act(async () => void (await c.marcar(1012, 'pendente')));
    expect(api.atualizarItemInventario).toHaveBeenLastCalledWith(1, 1012, { situacao: 'pendente' });
    expect(c.falhas.size).toBe(0);
  });

  it('as funções não mudam entre desenhos', async () => {
    api.atualizarItemInventario.mockResolvedValue(item(12, 'Mesa', { situacao: 'encontrado' }));
    await abrir();
    const { marcar, salvarObservacao, finalizar, cancelar } = c;
    await act(async () => void (await c.marcar(1012, 'encontrado')));
    expect(c).toMatchObject({ marcar, salvarObservacao, finalizar, cancelar });
  });
});

it('a observação vai sozinha, aparada, e vazia vira nulo', async () => {
  api.atualizarItemInventario.mockResolvedValue(item(12, 'Mesa'));
  await abrir();
  await act(async () => void (await c.salvarObservacao(1012, '  texto ')));
  expect(api.atualizarItemInventario).toHaveBeenLastCalledWith(1, 1012, { observacoes: 'texto' });
  await act(async () => void (await c.salvarObservacao(1012, '  ')));
  expect(api.atualizarItemInventario).toHaveBeenLastCalledWith(1, 1012, { observacoes: null });
});

describe('carga', () => {
  it('diz o motivo do erro', async () => {
    api.getInventario.mockRejectedValueOnce(erroDaApi('Inventário não encontrado'));
    await abrir();
    expect(c).toMatchObject({ carregando: false, erro: 'Inventário não encontrado' });
    desmontar();
    api.getInventario.mockRejectedValueOnce(new Error('rede'));
    await abrir();
    expect(c.erro).toBe('Não foi possível carregar o inventário.');
  });

  it('endereço que não é número nem chega à API', async () => {
    await abrir(NaN);
    expect(c).toMatchObject({ carregando: false, erro: 'Inventário não encontrado.' });
    expect(api.getInventario).not.toHaveBeenCalled();
  });

  it('descarta a resposta da sessão anterior', async () => {
    const velha = adiada<InventarioComItens>();
    api.getInventario.mockReturnValueOnce(velha.promessa);
    let trocar!: (id: number) => void;
    const { useState } = await import('react');
    function Troca() {
      const [id, setId] = useState(1);
      trocar = setId;
      return <Sonda id={id} />;
    }
    desmontar = (await montar(<Troca />)).desmontar;
    await act(async () => trocar(2));
    await act(async () => velha.resolver(inventario(1)));
    await assentar();
    expect(c.inventario!.id).toBe(2);
  });
});

it('finalizar e cancelar avisam quando falham', async () => {
  await abrir();
  api.finalizarInventario.mockResolvedValueOnce({});
  await act(async () => expect(await c.finalizar('  ')).toBe(true));
  expect(api.finalizarInventario).toHaveBeenCalledWith(1, { observacoes_finais: null });

  api.finalizarInventario.mockRejectedValueOnce(erroDaApi('Já finalizado'));
  await act(async () => expect(await c.finalizar('ok')).toBe(false));
  expect(toast.error).toHaveBeenLastCalledWith('Já finalizado', { duration: 8000 });

  api.cancelarInventario.mockRejectedValueOnce(new Error('rede'));
  await act(async () => expect(await c.cancelar()).toBe(false));
  expect(toast.error).toHaveBeenLastCalledWith('Não foi possível cancelar o inventário.', {
    duration: 8000,
  });
});
