import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import toast from 'react-hot-toast';
import { montar } from '../test/montar';
import { botao, campo, clicar, digitar, texto } from '../test/tela';
import type { Baixa } from '../types/baixas.types';
import type { Transferencia } from '../types/transferencias.types';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
const t = { aprovarTransferencia: vi.fn(), rejeitarTransferencia: vi.fn(), atualizar: vi.fn() };
const b = { aprovarBaixa: vi.fn(), rejeitarBaixa: vi.fn(), atualizar: vi.fn() };
vi.mock('../context/TransferenciasContext', () => ({ useTransferencias: () => t }));
vi.mock('../context/BaixasContext', () => ({ useBaixas: () => b }));
vi.mock('../context/PatrimoniosContext', () => {
  const cadastros = {
    patrimonios: [{ id: 1, nome: 'Mesa' }],
    categorias: [],
    setores: [
      { id: 1, nome: 'Oficina' },
      { id: 2, nome: 'Escritório' },
    ],
    usuarios: [{ id: 1, username: 'ana' }],
  };
  return { usePatrimonios: () => cadastros };
});

import { DecisaoModal, type Pedido } from './DecisaoModal';

const transferencia = {
  tipo: 'transferencia',
  dado: {
    id: 5,
    patrimonio_id: 1,
    setor_origem_id: 1,
    setor_destino_id: 2,
    responsavel_origem_id: 1,
    motivo: 'Mudança de sala',
    efetivada: false,
  } as Transferencia,
} satisfies Pedido;
const baixa = {
  tipo: 'baixa',
  dado: { id: 3, patrimonio_id: 1, tipo: 'perda', motivo: 'Sumiu na obra' } as Baixa,
} satisfies Pedido;

const aoFechar = vi.fn();
let desmontar = () => {};
const abrir = async (pedido: Pedido | null, decisao: 'aprovar' | 'rejeitar') => {
  desmontar = (
    await montar(<DecisaoModal pedido={pedido} decisao={decisao} aoFechar={aoFechar} />)
  ).desmontar;
};
beforeEach(() => vi.resetAllMocks());
afterEach(() => desmontar());

const recusa = (detail: unknown) => ({ response: { data: { detail } } });

describe('decidir um pedido', () => {
  it('sem pedido, fica fechada', async () => {
    await abrir(null, 'aprovar');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('mostra o bem, de onde para onde e o motivo', async () => {
    await abrir(transferencia, 'aprovar');
    expect(texto()).toContain('Aprovar transferência #5');
    expect(texto()).toContain('Mesa');
    expect(texto()).toContain('Oficina → Escritório');
    expect(texto()).toContain('ana (sem mudança registrada)');
    expect(texto()).toContain('Mudança de sala');
    expect(texto()).toContain('aguardando a efetivação');
  });

  it('aprovar transferência leva a observação e se é para efetivar', async () => {
    await abrir(transferencia, 'aprovar');
    await digitar('Observações (opcional)', ' Pode levar ');
    await clicar(document.querySelector('input[type="checkbox"]')!);
    await clicar('Aprovar');
    expect(t.aprovarTransferencia).toHaveBeenCalledWith(5, 'Pode levar', true);
    expect(aoFechar).toHaveBeenCalledOnce();
    expect(toast.success).toHaveBeenCalledWith('Transferência aprovada e efetivada.');
  });

  it('aprovar baixa avisa que o bem fica baixado', async () => {
    await abrir(baixa, 'aprovar');
    expect(texto()).toContain('Perda');
    expect(texto()).toContain('passa a constar como baixado');
    expect(document.querySelector('input[type="checkbox"]')).toBeNull();
    await clicar('Aprovar');
    expect(b.aprovarBaixa).toHaveBeenCalledWith(3, undefined);
  });

  it.each(['abcdefghi', '  abcdefgh  '])('rejeitar com motivo curto explica (%s)', async (curto) => {
    await abrir(baixa, 'rejeitar');
    await digitar('Motivo da rejeição', curto);
    await clicar('Rejeitar');
    expect(texto()).toContain('Explique o motivo em pelo menos 10 caracteres.');
    expect(b.rejeitarBaixa).not.toHaveBeenCalled();
  });

  it('rejeitar manda o motivo sem espaços nas pontas', async () => {
    await abrir(transferencia, 'rejeitar');
    await digitar('Motivo da rejeição', '  A sala está cheia ');
    await clicar('Rejeitar');
    expect(t.rejeitarTransferencia).toHaveBeenCalledWith(5, 'A sala está cheia');
    expect(toast.success).toHaveBeenCalledWith('Transferência rejeitada.');
  });

  it('dois cliques gravam uma vez', async () => {
    await abrir(baixa, 'aprovar');
    const b1 = botao('Aprovar');
    b1.click();
    b1.click();
    await clicar(document.body);
    expect(b.aprovarBaixa).toHaveBeenCalledOnce();
  });

  it('a recusa aparece na janela, que fica aberta, e a lista é atualizada', async () => {
    t.aprovarTransferencia.mockRejectedValue(recusa('Esta transferência já foi aprovada.'));
    await abrir(transferencia, 'aprovar');
    await clicar('Aprovar');
    expect(texto()).toContain('Esta transferência já foi aprovada.');
    expect(aoFechar).not.toHaveBeenCalled();
    expect(t.atualizar).toHaveBeenCalledOnce();
  });

  it('recusa em forma de lista vira a frase padrão', async () => {
    t.rejeitarTransferencia.mockRejectedValue(recusa([{ msg: 'curto' }]));
    await abrir(transferencia, 'rejeitar');
    await digitar('Motivo da rejeição', 'A sala está cheia');
    await clicar('Rejeitar');
    expect(texto()).toContain('Não foi possível rejeitar a transferência.');
    expect(campo('Motivo da rejeição').value).toBe('A sala está cheia');
  });
});
