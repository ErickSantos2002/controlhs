import { describe, it, expect } from 'vitest';
import type { Patrimonio } from '../types/patrimonios.types';
import { agrupar, contarPorStatus, reaisCurto } from './painel';

const bem = (id: number, resto: Partial<Patrimonio>) =>
  ({ id, nome: `Bem ${id}`, status: 'ativo', ...resto }) as Patrimonio;
const nomes = new Map([
  [1, 'Zinco'],
  [2, 'Aço'],
  [3, 'Couro'],
]);
const um = () => 1;

describe('agrupar', () => {
  it('soma por campo, do maior para o menor, com empate por nome', () => {
    const bens = [1, 2, 3, 3].map((setor_id, i) => bem(i + 1, { setor_id, valor_atual: 10 }));
    expect(agrupar(bens, 'setor_id', (b) => b.valor_atual ?? 0, nomes)).toEqual([
      { chave: '3', nome: 'Couro', valor: 20 },
      { chave: '2', nome: 'Aço', valor: 10 },
      { chave: '1', nome: 'Zinco', valor: 10 },
    ]);
    expect(agrupar(bens, 'setor_id', um, nomes, 2)).toHaveLength(2);
  });

  it('sem o campo ou apagado do cadastro, aparece mesmo assim', () => {
    const bens = [bem(1, {}), bem(2, {}), bem(3, { setor_id: 9 })];
    expect(agrupar(bens, 'setor_id', um, nomes).map((b) => b.nome)).toEqual(['Sem cadastro', '#9']);
  });

  it('soma zero ou negativa não vira barra', () => {
    const bens = [bem(1, { setor_id: 1 }), bem(2, { setor_id: 2 }), bem(3, { setor_id: 3 })];
    expect(agrupar(bens, 'setor_id', (b) => b.id - 2, nomes).map((b) => b.nome)).toEqual(['Couro']);
  });
});

it('conta por status', () => {
  const bens = (['ativo', 'ativo', 'baixado'] as const).map((status, i) => bem(i, { status }));
  expect(contarPorStatus(bens)).toEqual({ ativo: 2, manutencao: 0, baixado: 1 });
});

it.each([
  [1234567.89, 'R$ 1,2 mi'],
  [350000, 'R$ 350 mil'],
  [99999.5, 'R$ 99.999,50'],
  [-2500000, '-R$ 2,5 mi'],
])('%s curto é %s', (valor, texto) => {
  expect(reaisCurto(valor).replace(/\s/g, ' ')).toBe(texto);
});
