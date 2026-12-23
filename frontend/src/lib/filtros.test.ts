import { describe, it, expect } from 'vitest';
import { diaLocal, doMes, ehData, ehId, escreverNoEndereco, lerDoEndereco, lerOrdem } from './filtros';

process.env.TZ = 'America/Sao_Paulo';

const padrao = { busca: '', setor: '2', de: '' };
const validos = { busca: () => true, setor: ehId, de: ehData };
const q = (s: string) => new URLSearchParams(s);

describe('filtros no endereço', () => {
  it('o endereço vale mais que o padrão; o que não faz sentido fica no padrão', () => {
    expect(lerDoEndereco(q('setor=todos&busca=mesa'), padrao, validos)).toEqual({
      busca: 'mesa',
      setor: 'todos',
      de: '',
    });
    expect(lerDoEndereco(q('setor=abc&de=ontem'), padrao, validos)).toEqual(padrao);
  });

  it('campo travado não vem do endereço', () => {
    expect(lerDoEndereco(q('setor=5'), padrao, validos, ['setor']).setor).toBe('2');
  });

  it('escreve só o que difere do padrão', () => {
    expect(escreverNoEndereco({ ...padrao, setor: 'todos' }, padrao).toString()).toBe('setor=todos');
  });

  it('lê a ordem, e cai no padrão se não conhece', () => {
    const asc = { campo: 'id', direcao: 'asc' } as const;
    const desc = { campo: 'id', direcao: 'desc' } as const;
    expect(lerOrdem('-nome', ['id', 'nome'], asc)).toEqual({ campo: 'nome', direcao: 'desc' });
    expect(lerOrdem('xyz', ['id'], desc)).toEqual(desc);
    expect(lerOrdem(null, ['id'], desc)).toEqual(desc);
    expect(lerOrdem('id', ['id'], desc)).toEqual(asc);
  });
});

describe('datas dos filtros', () => {
  it('o dia é o de quem lê, não o de Londres', () => {
    expect(diaLocal('2026-12-23T01:00:00Z')).toBe('2026-12-22');
    expect(diaLocal(null)).toBe('');
    expect(diaLocal('xyz')).toBe('');
  });

  it('sabe o que é deste mês', () => {
    const hoje = new Date(2026, 11, 23);
    expect(doMes('2026-12-01T12:00:00Z', hoje)).toBe(true);
    expect(doMes('2026-12-01T01:00:00Z', hoje)).toBe(false);
    expect(doMes('2025-12-10T12:00:00Z', hoje)).toBe(false);
    expect(doMes(null, hoje)).toBe(false);
  });
});
