import { describe, expect, it } from 'vitest';
import {
  nomeRepetido,
  ordenarCadastros,
  recortarCadastros,
  recortarUsuarios,
  usoDaCategoria,
  usoDoSetor,
} from './cadastros';

const setores = [
  { id: 1, nome: 'Oficina', descricao: 'Manutenção', criado_em: '2026-02-01T12:00:00Z' },
  { id: 2, nome: 'administrativo', criado_em: '2026-01-01T12:00:00Z' },
  { id: 3, nome: 'Área técnica' },
];
const usuarios = [
  { id: 1, username: 'ana', role: { id: 1, name: 'Administrador' }, setor_id: 1, created_at: '2026-03-01T12:00:00Z' },
  { id: 2, username: 'beto', role: { id: 4, name: 'Usuário' }, setor_id: 1, created_at: '2026-01-01T12:00:00Z' },
];
const ids = (l: { id: number }[]) => l.map((x) => x.id);

describe('listas de cadastros', () => {
  it('busca por nome ou descrição, sem ligar para acento', () => {
    expect(ids(recortarCadastros(setores, ' manutencao '))).toEqual([1]);
    expect(ids(recortarCadastros(setores, 'AREA'))).toEqual([3]);
    expect(ids(recortarCadastros(setores, ''))).toEqual([1, 2, 3]);
  });

  it('usuário: por nome ou perfil', () => {
    expect(ids(recortarUsuarios(usuarios, 'bet'))).toEqual([2]);
    expect(ids(recortarUsuarios(usuarios, 'usuario'))).toEqual([2]);
  });

  it('ordena por ID, nome e criação, nos dois sentidos; sem data vai para o fim', () => {
    expect(ids(ordenarCadastros(setores, { campo: 'id', direcao: 'desc' }))).toEqual([3, 2, 1]);
    expect(ids(ordenarCadastros(setores, { campo: 'nome', direcao: 'asc' }))).toEqual([2, 3, 1]);
    expect(ids(ordenarCadastros(setores, { campo: 'criado', direcao: 'asc' }))).toEqual([2, 1, 3]);
    expect(ids(ordenarCadastros(setores, { campo: 'criado', direcao: 'desc' }))).toEqual([1, 2, 3]);
    expect(ids(ordenarCadastros(usuarios, { campo: 'nome', direcao: 'desc' }))).toEqual([2, 1]);
    expect(ids(ordenarCadastros(usuarios, { campo: 'criado', direcao: 'asc' }))).toEqual([2, 1]);
  });
});

describe('uso', () => {
  const bem = (id: number, setor_id: number, categoria_id = 1) => ({ id, nome: 'x', setor_id, categoria_id });
  const transf = (id: number, setor_origem_id: number, setor_destino_id: number) =>
    ({ id, patrimonio_id: 1, setor_origem_id, setor_destino_id }) as never;

  it.each([
    [1, [bem(1, 1), bem(2, 1)], usuarios, [], '2 bens e 2 pessoas usam este setor.'],
    [1, [bem(1, 1)], [], [], '1 bem usa este setor.'],
    [1, [], [usuarios[0]], [], '1 pessoa usa este setor.'],
    [7, [], usuarios, [transf(1, 7, 1), transf(2, 1, 7), transf(3, 7, 7)], '3 transferências usam este setor.'],
    [1, [bem(1, 1)], usuarios, [transf(1, 1, 2)], '1 bem, 2 pessoas e 1 transferência usam este setor.'],
    [9, [bem(1, 1)], usuarios, [], null],
  ])('setor %s', (id, patrimonios, pessoas, transferencias, frase) => {
    expect(usoDoSetor(id, { patrimonios, usuarios: pessoas, transferencias, inventarios: [] })).toBe(frase);
  });

  it('inventário que tem o setor ou a categoria como escopo conta', () => {
    const inventarios = [{ id: 1, filtro_setor_id: 1, filtro_categoria_id: 2 }] as never;
    const nada = { patrimonios: [], usuarios: [], transferencias: [], inventarios };
    expect(usoDoSetor(1, nada)).toBe('1 inventário usa este setor.');
    expect(usoDoSetor(2, nada)).toBeNull();
    expect(usoDaCategoria(2, [bem(1, 1, 2)], inventarios)).toBe(
      '1 bem e 1 inventário usam esta categoria.',
    );
  });

  it('categoria', () => {
    expect(usoDaCategoria(1, [bem(1, 1)], [])).toBe('1 bem usa esta categoria.');
    expect(usoDaCategoria(1, [bem(1, 1), bem(2, 2)], [])).toBe('2 bens usam esta categoria.');
    expect(usoDaCategoria(2, [bem(1, 1)], [])).toBeNull();
  });
});

describe('nomeRepetido', () => {
  it('não liga para caixa nem espaço, e ignora o próprio', () => {
    expect(nomeRepetido('  OFICINA ', setores)).toBe(true);
    expect(nomeRepetido('Oficina', setores, 1)).toBe(false);
    expect(nomeRepetido('Oficina 2', setores)).toBe(false);
  });
});
