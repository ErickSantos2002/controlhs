import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { montar } from '../../test/montar';
import { clicar, temBotao, texto } from '../../test/tela';

const usuarios = [
  { id: 1, username: 'ana' },
  { id: 2, username: 'beto' },
  { id: 3, username: 'caio' },
];
const setores = [
  { id: 1, nome: 'Oficina' },
  { id: 2, nome: 'Escritório' },
];
let t: Record<string, unknown>;
let b: Record<string, unknown>;
vi.mock('../../context/PatrimoniosContext', () => ({
  usePatrimonios: () => ({ usuarios, setores, categorias: [], patrimonios: [] }),
}));
vi.mock('../../context/TransferenciasContext', () => ({ useTransferencias: () => t }));
vi.mock('../../context/BaixasContext', () => ({ useBaixas: () => b }));
vi.mock('../AnexosSection', () => ({ AnexosSection: () => null }));

import { HistoricoDoBem } from './HistoricoDoBem';

const transferencia = {
  id: 5,
  patrimonio_id: 1,
  setor_origem_id: 1,
  setor_destino_id: 2,
  responsavel_origem_id: 1,
  responsavel_destino_id: 2,
  solicitante_id: 2,
  aprovado_por: 3,
  efetivada: false,
  motivo: 'Mudança de sala',
  motivo_rejeicao: 'Sala cheia',
  criado_em: '2026-03-10T12:00:00',
};
const baixa = {
  id: 8,
  patrimonio_id: 1,
  tipo: 'perda',
  motivo: 'Sumiu na obra',
  aprovado_por: 1,
  criado_em: '2026-05-10T12:00:00',
};
let desmontar = () => {};
const abrir = async () => {
  desmontar = (await montar(<HistoricoDoBem bemId={1} />)).desmontar;
};
beforeEach(() => {
  const comum = {
    loading: false,
    error: null,
    refreshData: vi.fn(),
    patrimonios: [],
    usuarios,
    setores,
    podeAprovar: () => true,
    podeEfetivar: () => true,
  };
  t = { ...comum, transferencias: [transferencia], getTransferenciaStatus: () => 'pendente' };
  b = { ...comum, baixas: [baixa], getBaixaStatus: () => 'pendente' };
});
afterEach(() => desmontar());

describe('histórico do bem', () => {
  it('mostra de onde para onde, quem, por quê, do mais novo para o mais antigo', async () => {
    await abrir();
    const [primeiro, segundo] = [...document.querySelectorAll('ol > li')].map((l) => l.textContent!);
    expect(primeiro).toContain('Baixa por perda');
    expect(primeiro).toContain('Sumiu na obra');
    expect(primeiro).toContain('Aprovada por ana');
    expect(primeiro.toLowerCase()).not.toContain('solicit');
    expect(primeiro).not.toContain('Pedida');
    expect(segundo).toContain('Oficina → Escritório');
    expect(segundo).toContain('ana → beto');
    expect(segundo).toContain('Pedida por beto');
    expect(segundo).toContain('Rejeitada por caio');
    expect(segundo).toContain('Mudança de sala');
    expect(segundo).toContain('Sala cheia');
  });

  it('destino vazio não vira traço nem "não muda"', async () => {
    t.transferencias = [{ ...transferencia, responsavel_destino_id: null }];
    await abrir();
    expect(texto()).toContain('ana (sem mudança registrada)');
  });

  it('sem movimentação, diz isso', async () => {
    t.transferencias = [{ ...transferencia, patrimonio_id: 2 }];
    b.baixas = [];
    await abrir();
    expect(texto()).toContain('Este bem ainda não teve transferência nem baixa.');
  });

  it.each(['t', 'b'])('falha ao carregar (%s) não diz que está vazio', async (qual) => {
    Object.assign(qual === 't' ? t : b, { error: 'Caiu', transferencias: [], baixas: [] });
    await abrir();
    expect(texto()).toContain('Caiu');
    expect(texto()).not.toContain('ainda não teve');
    await clicar('Tentar novamente');
    expect((qual === 't' ? t : b).refreshData).toHaveBeenCalled();
  });

  it('carregando não diz que está vazio', async () => {
    Object.assign(t, { loading: true, transferencias: [] });
    b.baixas = [];
    await abrir();
    expect(texto()).toContain('Carregando');
    expect(texto()).not.toContain('ainda não teve');
  });

  it('abre os detalhes só para ver, sem aprovar, rejeitar ou efetivar', async () => {
    await abrir();
    for (const [botao, titulo] of [
      ['Ver detalhes da transferência #5', 'Andamento'],
      ['Ver detalhes da baixa #8', 'Pedido'],
    ]) {
      await clicar(botao);
      expect(texto()).toContain(titulo);
      for (const acao of ['Aprovar', 'Rejeitar', 'Efetivar']) expect(temBotao(acao)).toBe(false);
      await clicar('Fechar');
      expect(texto()).not.toContain(titulo);
    }
  });
});
