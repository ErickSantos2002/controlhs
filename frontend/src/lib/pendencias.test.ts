import { describe, it, expect } from 'vitest';
import type { Baixa } from '../types/baixas.types';
import type { Transferencia } from '../types/transferencias.types';
import { lerDoEndereco } from './filtros';
import { travadosPara, type Pessoa } from './patrimonios';
import { pendenciasDe } from './pendencias';
import { filtrosPadraoT, recortarTransferencias, VALIDOS_T } from './transferencias';

const nomes = { bem: String, serie: () => '', setor: String, pessoa: String };
const t = (
  id: number,
  [de, para]: [number, number],
  [quem, novo]: [number, number | null],
  resto: Partial<Transferencia> = {},
) =>
  ({
    id,
    patrimonio_id: id,
    setor_origem_id: de,
    setor_destino_id: para,
    responsavel_origem_id: quem,
    responsavel_destino_id: novo,
    efetivada: false,
    ...resto,
  }) as Transferencia;
const transferencias = [
  t(1, [1, 2], [4, 5]),
  t(2, [2, 3], [5, 6]),
  t(3, [1, 3], [6, 4]),
  t(4, [1, 3], [4, null], { aprovado_por: 1 }),
  t(5, [2, 3], [4, 5], { motivo_rejeicao: 'Sala cheia' }),
  t(6, [2, 3], [4, 5], { aprovado_por: 1, efetivada: true }),
];
const baixas = [{ id: 1 }, { id: 2, aprovado_por: 1 }, { id: 3, rejeitado_por: 1 }] as Baixa[];

const adm: Pessoa = { id: 1, role: 'Administrador', setorId: '1' };
const gestor: Pessoa = { id: 2, role: 'Gestor', setorId: '2' };
const gerente: Pessoa = { id: 5, role: 'Gerente', setorId: '1' };
const comum: Pessoa = { id: 4, role: 'Usuário', setorId: '1' };
const textos = (p: Pessoa, ts = transferencias, bs = baixas) =>
  pendenciasDe(ts, bs, p, nomes).map((x) => x.texto);

describe('pendências', () => {
  it('Administrador vê tudo o que espera decisão', () => {
    expect(textos(adm)).toEqual([
      '3 transferências aguardando aprovação',
      '1 transferência aguardando efetivação',
      '1 baixa aguardando aprovação',
    ]);
  });

  it('Gestor aprova o que envolve o setor dele e efetiva de qualquer setor', () => {
    expect(textos(gestor)).toEqual([
      '2 transferências aguardando aprovação',
      '1 transferência aguardando efetivação',
    ]);
    const efetivar = pendenciasDe(transferencias, baixas, gestor, nomes)[1];
    expect(efetivar.para).toContain('setor=todos');
  });

  it('Gestor sem setor não tem o que aprovar', () => {
    expect(textos({ ...gestor, setorId: '' })).toEqual(['1 transferência aguardando efetivação']);
  });

  it('quem não aprova vê as dele, na origem ou no destino', () => {
    expect(textos(gerente)).toEqual(['2 transferências suas aguardando aprovação']);
    expect(textos(comum)).toEqual(['2 transferências suas aguardando aprovação']);
    expect(textos({ ...comum, id: 99 })).toEqual([]);
  });

  it('uma só fica no singular; nenhuma, sem linha', () => {
    expect(textos(adm, [], [])).toEqual([]);
    expect(textos(adm, [transferencias[0]], [])).toEqual(['1 transferência aguardando aprovação']);
    expect(textos(comum, [transferencias[0]], [])).toEqual([
      '1 transferência sua aguardando aprovação',
    ]);
    expect(textos(adm, [], [baixas[0], { ...baixas[0], id: 9 }])).toEqual([
      '2 baixas aguardando aprovação',
    ]);
  });

  it.each([adm, gestor, gerente, comum])('$role: a lista aberta mostra a mesma quantidade', (p) => {
    const linhas = pendenciasDe(transferencias, baixas, p, nomes).filter((l) =>
      l.para.startsWith('/transferencias?'),
    );
    expect(linhas.length).toBeGreaterThan(0);
    for (const linha of linhas) {
      const filtros = lerDoEndereco(
        new URLSearchParams(linha.para.split('?')[1]),
        filtrosPadraoT(p),
        VALIDOS_T,
        travadosPara(p.role),
      );
      expect(recortarTransferencias(transferencias, filtros, nomes)).toHaveLength(linha.quantidade);
    }
  });
});
