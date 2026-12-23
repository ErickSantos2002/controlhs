import { describe, it, expect } from 'vitest';
import type { Inventario } from '../types/inventarios.types';
import type { Patrimonio } from '../types/patrimonios.types';
import { lerDoEndereco } from './filtros';
import {
  bensDoEscopo,
  contarInventarios,
  escopoDe,
  FILTROS_PADRAO_I,
  ordenarInventarios,
  recortarInventarios,
  VALIDOS_I,
} from './inventarios';

/** Meia hora antes da meia-noite de quem lê: em Londres já é o dia seguinte. */
const noite = (dia: number) => new Date(2026, 2, dia, 23, 30).toISOString();
const sessao = (id: number, resto: Partial<Inventario> = {}) =>
  ({
    id,
    titulo: `Sessão ${id}`,
    tipo: 'geral',
    status: 'em_andamento',
    responsavel_id: 1,
    data_inicio: noite(id),
    ...resto,
  }) as Inventario;

const LISTA = [
  sessao(1, { titulo: 'Conferência da Oficina', tipo: 'por_setor', status: 'concluido' }),
  sessao(2, { descricao: 'Bens da matriz e do depósito', responsavel_id: 2 }),
  sessao(3, { tipo: 'por_categoria', status: 'cancelado', responsavel_id: null }),
];
const ids = (mudanca: Partial<typeof FILTROS_PADRAO_I>) =>
  recortarInventarios(LISTA, { ...FILTROS_PADRAO_I, ...mudanca }).map((i) => i.id);

describe('recortarInventarios', () => {
  it('sem filtro, mostra tudo', () => expect(ids({})).toEqual([1, 2, 3]));
  it('busca no título e na descrição, sem ligar para acento', () => {
    expect(ids({ busca: ' conferencia ' })).toEqual([1]);
    expect(ids({ busca: 'DEPOSITO' })).toEqual([2]);
  });
  it('recorta por status, tipo e responsável', () => {
    expect(ids({ status: 'cancelado' })).toEqual([3]);
    expect(ids({ tipo: 'por_setor' })).toEqual([1]);
    expect(ids({ responsavel: '2' })).toEqual([2]);
  });
  it('o período vale pelo dia de quem lê e inclui as pontas', () => {
    expect(ids({ de: '2026-03-02' })).toEqual([2, 3]);
    expect(ids({ ate: '2026-03-02' })).toEqual([1, 2]);
    expect(ids({ de: '2026-03-02', ate: '2026-03-02' })).toEqual([2]);
  });
});

it('valor sem sentido no endereço fica no padrão', () => {
  const endereco = new URLSearchParams('status=aberto&tipo=x&responsavel=abc&de=ontem&ate=2026-13-45');
  expect(lerDoEndereco(endereco, FILTROS_PADRAO_I, VALIDOS_I)).toEqual(FILTROS_PADRAO_I);
  const bom = lerDoEndereco(
    new URLSearchParams('status=concluido&tipo=geral'),
    FILTROS_PADRAO_I,
    VALIDOS_I,
  );
  expect(bom).toMatchObject({ status: 'concluido', tipo: 'geral' });
});

it('ordena pelo início; no empate, o maior ID primeiro', () => {
  const lista = [...LISTA, sessao(9, { data_inicio: LISTA[1].data_inicio })];
  const em = (direcao: 'asc' | 'desc') =>
    ordenarInventarios(lista, { campo: 'inicio', direcao }).map((i) => i.id);
  expect(em('desc')).toEqual([3, 9, 2, 1]);
  expect(em('asc')).toEqual([1, 9, 2, 3]);
});

it('conta por status', () => {
  expect(contarInventarios(LISTA)).toEqual({
    total: 3,
    emAndamento: 1,
    concluidos: 1,
    cancelados: 1,
  });
});

it.each([
  [{ tipo: 'geral' }, 'Geral'],
  [{ tipo: 'por_setor', filtro_setor_id: 4 }, 'Por setor: S4'],
  [{ tipo: 'por_setor', filtro_setor_id: null }, 'Por setor (setor excluído)'],
  [{ tipo: 'por_categoria', filtro_categoria_id: 5 }, 'Por categoria: C5'],
  [{ tipo: 'por_categoria', filtro_categoria_id: null }, 'Por categoria (categoria excluída)'],
] as [Partial<Inventario>, string][])('escopo %#: %s', (inv, texto) => {
  const nomes = { setor: (id?: number | null) => `S${id}`, categoria: (id?: number | null) => `C${id}` };
  expect(escopoDe(sessao(1, inv), nomes)).toBe(texto);
});

it('conta os bens que a API vai incluir, com os baixados à parte', () => {
  const bens = [
    { id: 1, setor_id: 1, categoria_id: 1, status: 'ativo' },
    { id: 2, setor_id: 1, categoria_id: 2, status: 'baixado' },
    { id: 3, setor_id: 2, categoria_id: 2, status: 'manutencao' },
  ] as Patrimonio[];
  expect(bensDoEscopo(bens, 'geral')).toEqual({ total: 3, baixados: 1 });
  expect(bensDoEscopo(bens, 'por_setor', 2)).toEqual({ total: 1, baixados: 0 });
  expect(bensDoEscopo(bens, 'por_categoria', 2)).toEqual({ total: 2, baixados: 1 });
  expect(bensDoEscopo(bens, 'por_setor')).toEqual({ total: 0, baixados: 0 });
});
