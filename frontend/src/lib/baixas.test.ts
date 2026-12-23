import { describe, it, expect } from 'vitest';
import type { Baixa } from '../types/baixas.types';
import {
  contarBaixas,
  FILTROS_PADRAO_B,
  linhasDoExcelB,
  ordenarBaixas,
  recortarBaixas,
  type FiltrosDeBaixa,
} from './baixas';
import type { Nomes } from './filtros';

const nomes: Nomes = {
  bem: (id) => (id === 1 ? 'Mesa' : `#${id}`),
  serie: (id) => (id === 1 ? 'SN-1' : ''),
  setor: () => '—',
  pessoa: (id) => (id ? `pessoa${id}` : '—'),
};
const b = (id: number, resto: Partial<Baixa> = {}): Baixa => ({
  id,
  patrimonio_id: 2,
  tipo: 'perda',
  motivo: 'Sumiu na obra',
  ...resto,
});
const com = (lista: Baixa[], f: Partial<FiltrosDeBaixa>) =>
  recortarBaixas(lista, { ...FILTROS_PADRAO_B, ...f }, nomes).map((x) => x.id);

describe('baixas', () => {
  it('filtra por situação, tipo, bem e busca', () => {
    const lista = [
      b(1, { patrimonio_id: 1, tipo: 'venda' }),
      b(2, { aprovado_por: 1 }),
      b(3, { rejeitado_por: 1, motivo: null as never }),
    ];
    expect(com(lista, { status: 'pendente' })).toEqual([1]);
    expect(com(lista, { tipo: 'venda' })).toEqual([1]);
    expect(com(lista, { patrimonio: '1' })).toEqual([1]);
    expect(com(lista, { busca: 'sn-1' })).toEqual([1]);
    expect(com(lista, { busca: '0001' })).toEqual([1]);
    expect(com(lista, { busca: 'obra' })).toEqual([1, 2]);
  });

  it('ordena pelo ID', () => {
    const ids = ordenarBaixas([b(1), b(2)], { campo: 'id', direcao: 'desc' }).map((x) => x.id);
    expect(ids).toEqual([2, 1]);
  });

  it('conta pelo mês da decisão', () => {
    const criado_em = '2026-11-10T12:00:00Z';
    const lista = [
      b(1, { criado_em, aprovado_por: 1, data_aprovacao: '2026-12-05T12:00:00Z' }),
      b(2, { criado_em, rejeitado_por: 1, data_rejeicao: '2026-12-05T12:00:00Z' }),
      b(3, { criado_em: '2026-12-05T12:00:00Z' }),
    ];
    expect(contarBaixas(lista, new Date(2026, 11, 23))).toEqual({
      total: 3,
      pendentes: 1,
      aprovadasNoMes: 1,
      rejeitadasNoMes: 1,
    });
  });

  it('o Excel tem as 6 colunas de sempre, com quem decidiu', () => {
    const linhas = linhasDoExcelB(
      [b(1, { aprovado_por: 1 }), b(2, { rejeitado_por: 2 }), b(3, { tipo: 'outro' as never })],
      nomes,
    );
    expect(linhas[0]).toEqual({
      ID: 1,
      Patrimônio: '#2',
      'Tipo de Baixa': 'Perda',
      Motivo: 'Sumiu na obra',
      Status: 'Aprovada',
      Responsável: 'pessoa1',
    });
    expect(linhas.map((l) => l.Responsável)).toEqual(['pessoa1', 'pessoa2', '-']);
    expect(linhas[2]['Tipo de Baixa']).toBe('outro');
  });
});
