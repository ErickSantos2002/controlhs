import { act } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { assentar, montar } from '../test/montar';
import { clicar, temBotao, texto } from '../test/tela';
import type { Baixa } from '../types/baixas.types';
import type { Transferencia } from '../types/transferencias.types';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () => ({
  listAnexos: vi.fn(),
  deleteAnexo: vi.fn(),
  downloadAnexo: vi.fn(),
  uploadAnexo: vi.fn(),
}));
vi.mock('../context/PatrimoniosContext', () => {
  const cadastros = {
    patrimonios: [{ id: 1, nome: 'Mesa', numero_serie: 'SN-1', valor_atual: 250 }],
    categorias: [],
    setores: [
      { id: 1, nome: 'Oficina' },
      { id: 2, nome: 'Escritório' },
    ],
    usuarios: [
      { id: 1, username: 'ana' },
      { id: 2, username: 'beto' },
    ],
  };
  return { usePatrimonios: () => cadastros };
});
let pode = true;
vi.mock('../context/TransferenciasContext', async () => {
  const { calcularStatusTransferencia: status } = await import('../types/transferencias.types');
  return {
    useTransferencias: () => ({
      podeAprovar: () => pode,
      podeEfetivar: (t: Transferencia) => pode && status(t) === 'aprovada',
    }),
  };
});
vi.mock('../context/BaixasContext', () => ({ useBaixas: () => ({ podeAprovar: () => pode }) }));

import * as controlapi from '../services/controlapi';
import BaixaDetalhes from './BaixaDetalhes';
import TransferenciaDetalhes from './TransferenciaDetalhes';

const api = vi.mocked(controlapi);
const aoFechar = vi.fn();
const aoDecidir = vi.fn();
const aoEfetivar = vi.fn();
let desmontar = () => {};

const t = (resto: Partial<Transferencia> = {}): Transferencia => ({
  id: 5,
  patrimonio_id: 1,
  setor_origem_id: 1,
  setor_destino_id: 2,
  responsavel_origem_id: 1,
  solicitante_id: 2,
  efetivada: false,
  motivo: 'Mudança de sala',
  criado_em: '2026-03-10T12:00:00',
  ...resto,
});
const b = (resto: Partial<Baixa> = {}): Baixa => ({
  id: 3,
  patrimonio_id: 1,
  tipo: 'perda',
  motivo: 'Sumiu na obra',
  criado_em: '2026-03-10T12:00:00',
  ...resto,
});
const abrirT = async (dado: Transferencia, soVer = false) => {
  desmontar = (
    await montar(
      <TransferenciaDetalhes
        transferencia={dado}
        aoFechar={aoFechar}
        {...(!soVer && { aoDecidir, aoEfetivar })}
      />,
    )
  ).desmontar;
};
const abrirB = async (dado: Baixa, soVer = false) => {
  desmontar = (
    await montar(
      <BaixaDetalhes baixa={dado} aoFechar={aoFechar} {...(!soVer && { aoDecidir })} />,
    )
  ).desmontar;
};
const esc = async () => {
  await act(async () => {
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
  await assentar();
};

beforeEach(() => {
  vi.resetAllMocks();
  pode = true;
  api.listAnexos.mockResolvedValue([]);
});
afterEach(() => desmontar());

describe('detalhes da transferência', () => {
  it('mostra bem, movimentação e pedido', async () => {
    await abrirT(t());
    for (const parte of [
      'Transferência #5',
      'Mesa',
      'SN-1',
      '250,00',
      'Oficina → Escritório',
      'ana (sem mudança registrada)',
      'Mudança de sala',
      'Pedida por beto',
      '10/03/2026',
    ])
      expect(texto()).toContain(parte);
  });

  it('rejeitada mostra data e motivo, mesmo sem saber por quem', async () => {
    await abrirT(t({ motivo_rejeicao: 'Sala cheia', data_aprovacao: '2026-03-12T12:00:00' }));
    expect(texto()).toContain('Rejeitada');
    expect(texto()).toContain('Sala cheia');
    expect(texto()).toContain('12/03/2026');
    for (const acao of ['Aprovar', 'Rejeitar', 'Efetivar']) expect(temBotao(acao)).toBe(false);
  });

  it('aprovada mostra quem, quando e a observação, e deixa efetivar', async () => {
    await abrirT(
      t({ aprovado_por: 1, data_aprovacao: '2026-03-12T12:00:00', observacoes: 'Levar na sexta' }),
    );
    expect(texto()).toContain('Aprovada por ana');
    expect(texto()).toContain('Levar na sexta');
    expect(texto()).toContain('Falta efetivar');
    expect(temBotao('Aprovar')).toBe(false);
    await clicar('Efetivar');
    expect(aoEfetivar).toHaveBeenCalledOnce();
  });

  it('explica a situação', async () => {
    await abrirT(t());
    expect(texto()).toContain('Aguarda a decisão de um gestor ou administrador');
    desmontar();
    await abrirT(t({ aprovado_por: 1, efetivada: true, data_efetivacao: '2026-03-14T12:00:00' }));
    expect(texto()).toContain('O bem já está no novo destino');
    expect(texto()).toContain('14/03/2026');
  });

  it('pendente leva a decisão a quem pode', async () => {
    await abrirT(t());
    await clicar('Rejeitar');
    await clicar('Aprovar');
    expect(aoDecidir.mock.calls).toEqual([['rejeitar'], ['aprovar']]);
  });

  it('sem permissão, ou só para ver, não há botão de decisão', async () => {
    pode = false;
    await abrirT(t());
    expect(temBotao('Aprovar')).toBe(false);
    desmontar();
    pode = true;
    await abrirT(t({ aprovado_por: 1 }), true);
    expect(temBotao('Efetivar')).toBe(false);
  });

  it('cadastro apagado aparece como #id', async () => {
    await abrirT(t({ patrimonio_id: 9, setor_destino_id: 8, solicitante_id: 7 }));
    for (const parte of ['#9', 'Oficina → #8', 'Pedida por #7']) expect(texto()).toContain(parte);
  });
});

describe('detalhes da baixa', () => {
  it('mostra bem, tipo, data do pedido, observação e anexos', async () => {
    await abrirB(
      b({ aprovado_por: 1, data_aprovacao: '2026-03-12T12:00:00', observacoes: 'Descartar logo' }),
    );
    for (const parte of [
      'Baixa #3',
      'Mesa',
      'Perda',
      'Sumiu na obra',
      '10/03/2026',
      'Aprovada por ana',
      '12/03/2026',
      'Descartar logo',
      'Anexos',
    ])
      expect(texto()).toContain(parte);
    expect(api.listAnexos).toHaveBeenCalledWith({ baixa_id: 3 });
  });

  it('rejeitada mostra por quem e o motivo', async () => {
    await abrirB(b({ rejeitado_por: 2, motivo_rejeicao: 'Ainda tem conserto' }));
    expect(texto()).toContain('Rejeitada por beto');
    expect(texto()).toContain('Ainda tem conserto');
    expect(temBotao('Aprovar')).toBe(false);
  });

  it('pendente leva a decisão só a quem pode', async () => {
    await abrirB(b());
    await clicar('Aprovar');
    expect(aoDecidir).toHaveBeenCalledWith('aprovar');
    desmontar();
    pode = false;
    await abrirB(b());
    expect(temBotao('Rejeitar')).toBe(false);
  });

  it('Esc na pergunta de excluir anexo fecha só a pergunta', async () => {
    api.listAnexos.mockResolvedValue([
      { id: 1, baixa_id: 3, tipo: 'foto', caminho_arquivo: 'a/foto.png', enviado_por: 1 } as never,
    ]);
    await abrirB(b());
    const lixeira = [...document.querySelectorAll('button')].find((x) =>
      (x.getAttribute('aria-label') ?? '').startsWith('Excluir'),
    )!;
    lixeira.focus();
    await clicar(lixeira);
    expect(texto()).toContain('Não dá para desfazer');
    await esc();
    expect(texto()).not.toContain('Não dá para desfazer');
    expect(aoFechar).not.toHaveBeenCalled();
    await esc();
    expect(aoFechar).toHaveBeenCalledOnce();
  });
});
