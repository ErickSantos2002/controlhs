import { it, expect } from 'vitest';
import type { Baixa } from '../types/baixas.types';
import { calcularStatusTransferencia, type Transferencia } from '../types/transferencias.types';
import { montarHistorico } from './historicoDoBem';

const t = (id: number, resto: Partial<Transferencia> = {}) =>
  ({ id, patrimonio_id: 1, efetivada: false, ...resto }) as Transferencia;
const b = (id: number, resto: Partial<Baixa> = {}) =>
  ({ id, patrimonio_id: 1, tipo: 'perda', motivo: 'x', ...resto }) as Baixa;

it('junta só o que é do bem, do mais recente para o mais antigo', () => {
  const h = montarHistorico(
    1,
    [
      t(1, { criado_em: '2026-01-01T10:00:00Z' }),
      t(2, { data_transferencia: '2026-03-01T10:00:00Z' }),
      t(3, { patrimonio_id: 2, criado_em: '2026-05-01T10:00:00Z' }),
    ],
    [b(1, { criado_em: '2026-02-01T10:00:00Z' }), b(2, { data_baixa: '2026-04-01T10:00:00Z' })],
  );
  expect(h.map((m) => `${m.tipo} ${m.dado.id}`)).toEqual([
    'baixa 2',
    'transferencia 2',
    'baixa 1',
    'transferencia 1',
  ]);
});
it('situação da transferência', () => {
  expect(calcularStatusTransferencia(t(1))).toBe('pendente');
  expect(calcularStatusTransferencia(t(1, { aprovado_por: 1 }))).toBe('aprovada');
  expect(calcularStatusTransferencia(t(1, { aprovado_por: 1, efetivada: true }))).toBe('concluida');
  expect(calcularStatusTransferencia(t(1, { motivo_rejeicao: 'não' }))).toBe('rejeitada');
});
