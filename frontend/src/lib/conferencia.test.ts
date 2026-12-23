import { describe, it, expect } from 'vitest';
import type { ItemInventario, SituacaoItem } from '../types/inventarios.types';
import { contarItens, lerIdDoBem, mostrarIdDoBem, recortarItens } from './conferencia';

const item = (
  id: number,
  nome: string,
  serie: string | null,
  situacao: SituacaoItem = 'pendente',
): ItemInventario => ({
  id: id + 1000,
  inventario_id: 1,
  patrimonio_id: id,
  situacao,
  criado_em: '',
  atualizado_em: '',
  patrimonio: { id, nome, numero_serie: serie },
});

const tudo = { busca: '', situacao: 'todos', bemLido: null, fixados: new Set<number>() } as const;
const ids = (r: ItemInventario[]) => r.map((i) => i.patrimonio_id);
const lista = [
  item(30, 'Notebook', 'X12'),
  item(12, 'Mesa', null, 'encontrado'),
  item(120, 'Cadeira', 'AB'),
];

describe('ID do bem', () => {
  it.each([
    ['0123', 123],
    ['123', 123],
    [' #0123 ', 123],
    ['SN123', null],
    ['', null],
    ['0', null],
    ['12 3', null],
  ])('lê %j', (texto, id) => expect(lerIdDoBem(texto)).toBe(id));

  it('é mostrado como na etiqueta', () => {
    expect(mostrarIdDoBem(7)).toBe('#0007');
    expect(mostrarIdDoBem(12345)).toBe('#12345');
  });
});

describe('recorte da lista', () => {
  it('com zeros à esquerda, só o ID exato', () =>
    expect(ids(recortarItens(lista, { ...tudo, busca: '0012' }))).toEqual([12]));

  it('número acha também a série, com o ID exato primeiro', () =>
    expect(ids(recortarItens([...lista, item(5, 'Mouse', '12')], { ...tudo, busca: '12' }))).toEqual(
      [12, 5, 30],
    ));

  it('trecho do nome ignora maiúscula e acento', () =>
    expect(ids(recortarItens([item(1, 'Balança', null)], { ...tudo, busca: 'BALANCA' }))).toEqual([
      1,
    ]));

  it('sem busca, ordena pelo ID do bem', () =>
    expect(ids(recortarItens(lista, tudo))).toEqual([12, 30, 120]));

  it('o filtro mantém o recém-marcado', () => {
    expect(ids(recortarItens(lista, { ...tudo, situacao: 'pendente' }))).toEqual([30, 120]);
    expect(
      ids(recortarItens(lista, { ...tudo, situacao: 'pendente', fixados: new Set([1012]) })),
    ).toEqual([12, 30, 120]);
  });

  it('bem lido aparece sozinho, mesmo fora do filtro', () =>
    expect(
      ids(recortarItens(lista, { ...tudo, busca: '12', bemLido: 12, situacao: 'pendente' })),
    ).toEqual([12]));
});

it('conta cada situação', () =>
  expect(contarItens(lista)).toEqual({
    total_itens: 3,
    encontrados: 1,
    nao_encontrados: 0,
    divergencias: 0,
    conferidos: 0,
    pendentes: 2,
  }));
