import { describe, it, expect } from 'vitest';
import { codigoDoBem } from './conferencia';
import type { Patrimonio } from '../types/patrimonios.types';
import { escreverNoEndereco, lerDoEndereco } from './filtros';
import {
  filtrosPadrao,
  ordenarBens,
  recortarBens,
  totalizar,
  travadosPara,
  VALIDOS_BENS,
  type FiltrosDeBens,
  type Pessoa,
} from './patrimonios';

const adm = { id: 1, role: 'Administrador', setorId: '2' };
const gestor = { id: 3, role: 'Gestor', setorId: '2' };
const comum = { id: 4, role: 'Usuário', setorId: '2' };
const tudo = filtrosPadrao(adm);
const q = (s: string) => new URLSearchParams(s);
// Como a tela lê e escreve o endereço, por `useListaNoEndereco`.
const lerFiltros = (endereco: URLSearchParams, p: Pessoa) =>
  lerDoEndereco(endereco, filtrosPadrao(p), VALIDOS_BENS, travadosPara(p.role));
const escreverFiltros = (f: FiltrosDeBens, p: Pessoa) => escreverNoEndereco(f, filtrosPadrao(p));

const bem = (id: number, resto: Partial<Patrimonio> = {}): Patrimonio => ({
  id,
  nome: `Bem ${String.fromCharCode(64 + id)}`,
  categoria_id: 1,
  setor_id: 1,
  responsavel_id: 1,
  data_aquisicao: '2025-01-10',
  valor_aquisicao: 1000,
  valor_atual: 500,
  status: 'ativo',
  ...resto,
});
const ids = (b: Patrimonio[]) => b.map((p) => p.id);
const hoje = new Date(2026, 11, 23);
const com = (b: Patrimonio[], f: Partial<FiltrosDeBens>) =>
  ids(recortarBens(b, { ...tudo, ...f }, hoje));

describe('filtro padrão', () => {
  it('segue o perfil', () => {
    expect(filtrosPadrao(adm)).toMatchObject({ setor: 'todos', responsavel: 'todos' });
    expect(filtrosPadrao({ ...gestor, role: 'Gerente' }).setor).toBe('todos');
    expect(filtrosPadrao(gestor).setor).toBe('2');
    expect(filtrosPadrao({ ...gestor, setorId: '' }).setor).toBe('todos');
    expect(filtrosPadrao(comum)).toMatchObject({ setor: 'todos', responsavel: '4' });
  });
});

describe('filtros no endereço', () => {
  it('o padrão não aparece', () => {
    expect(escreverFiltros(filtrosPadrao(gestor), gestor).toString()).toBe('');
    expect(lerFiltros(q(''), gestor)).toEqual(filtrosPadrao(gestor));
  });
  it('gestor pode ver todos os setores', () => {
    const f = lerFiltros(q('setor=todos'), gestor);
    expect(f.setor).toBe('todos');
    expect(escreverFiltros(f, gestor).toString()).toBe('setor=todos');
  });
  it('usuário comum não troca o responsável', () => {
    expect(lerFiltros(q('responsavel=1'), comum).responsavel).toBe('4');
    expect(lerFiltros(q('responsavel=todos'), comum).responsavel).toBe('4');
  });
  it('valor sem sentido é ignorado', () => {
    expect(
      lerFiltros(q('setor=abc&categoria=-1&status=x&especial=x&de=ontem&ate=2024-13-45'), adm),
    ).toEqual(tudo);
  });
  it('vai e volta com tudo preenchido', () => {
    const f: FiltrosDeBens = {
      busca: 'mesa & cadeira',
      categoria: '3',
      setor: '5',
      status: 'baixado',
      responsavel: '9',
      de: '2020-01-01',
      ate: '2024-12-31',
      especial: 'depreciados',
    };
    expect(lerFiltros(q(escreverFiltros(f, adm).toString()), adm)).toEqual(f);
  });
});

describe('recorte', () => {
  it('busca por nome, descrição, série e ID exato', () => {
    const b = [
      bem(1, { nome: 'Câmera' }),
      bem(2, { descricao: 'com CÂMERA' }),
      bem(12),
      bem(120, { nome: 'x', numero_serie: 'SN-12' }),
    ];
    expect(com(b, { busca: 'camera' })).toEqual([1, 2]);
    expect(com(b, { busca: ' 0012 ' })).toEqual([12]);
    expect(com(b, { busca: '#0012' })).toEqual([12]);
    expect(com(b, { busca: '12' })).toEqual([12, 120]);
  });
  it('por categoria, setor, status e responsável', () => {
    const b = [bem(1), bem(2, { categoria_id: 2, setor_id: 2, status: 'baixado', responsavel_id: 2 })];
    expect(com(b, { categoria: '2' })).toEqual([2]);
    expect(com(b, { setor: '2' })).toEqual([2]);
    expect(com(b, { status: 'baixado' })).toEqual([2]);
    expect(com(b, { responsavel: '2' })).toEqual([2]);
  });
  it('período inclui as duas pontas e deixa fora quem não tem data', () => {
    const b = [
      bem(1, { data_aquisicao: '2024-01-01' }),
      bem(2, { data_aquisicao: '2024-01-31' }),
      bem(3, { data_aquisicao: '2024-02-01' }),
      bem(4, { data_aquisicao: undefined }),
    ];
    expect(com(b, { de: '2024-01-01', ate: '2024-01-31' })).toEqual([1, 2]);
    expect(com(b, { ate: '2024-01-31' })).toEqual([1, 2]);
  });
  it('acima de 5 anos', () => {
    const b = [
      bem(1, { data_aquisicao: '2021-12-23' }),
      bem(2, { data_aquisicao: '2021-12-24' }),
      bem(3, { data_aquisicao: null as never }),
    ];
    expect(com(b, { especial: 'antigos' })).toEqual([1]);
  });
  it('depreciados até 10% e alto valor residual desde 70%', () => {
    const b = [
      bem(1, { valor_atual: 100 }),
      bem(2, { valor_atual: 110 }),
      bem(3, { valor_atual: 690 }),
      bem(4, { valor_atual: 700 }),
      bem(5, { valor_atual: null as never, valor_aquisicao: null as never }),
      bem(6, { valor_atual: 0 }),
    ];
    expect(com(b, { especial: 'depreciados' })).toEqual([1, 6]);
    expect(com(b, { especial: 'em_alta' })).toEqual([4]);
  });
});

describe('ordem, totais e código', () => {
  const b = [
    bem(2, { nome: 'Árvore', data_aquisicao: '2024-01-01', valor_atual: 5 }),
    bem(10, { nome: 'banco', data_aquisicao: undefined, valor_atual: undefined }),
    bem(1, { nome: 'Zebra', data_aquisicao: '2023-01-01', valor_atual: 50 }),
  ];
  it('ordena nos dois sentidos sem mexer na lista recebida', () => {
    expect(ids(ordenarBens(b, 'id', 'asc'))).toEqual([1, 2, 10]);
    expect(ids(ordenarBens(b, 'id', 'desc'))).toEqual([10, 2, 1]);
    expect(ids(ordenarBens(b, 'nome', 'asc'))).toEqual([2, 10, 1]);
    expect(ids(ordenarBens(b, 'data_aquisicao', 'asc'))).toEqual([10, 1, 2]);
    expect(ids(ordenarBens(b, 'valor_atual', 'desc'))).toEqual([1, 2, 10]);
    expect(ids(b)).toEqual([2, 10, 1]);
  });
  it('totaliza', () => {
    expect(totalizar([bem(1), bem(2, { valor_atual: undefined })])).toEqual({
      total: 2,
      valor: 500,
      depreciacao: 1500,
    });
  });
  it('código como na etiqueta', () => {
    expect(codigoDoBem(1)).toBe('0001');
    expect(codigoDoBem(12345)).toBe('12345');
  });
});
