import { describe, it, expect } from 'vitest';
import type { Transferencia } from '../types/transferencias.types';
import type { Nomes } from './filtros';
import {
  contarTransferencias,
  deParaTexto,
  filtrosPadraoT,
  linhasDoExcelT,
  ordenarTransferencias,
  recortarTransferencias,
  type FiltrosDeTransferencia,
} from './transferencias';

process.env.TZ = 'America/Sao_Paulo';

const adm = { id: 1, role: 'Administrador', setorId: '2' };
const gestor = { id: 3, role: 'Gestor', setorId: '2' };
const comum = { id: 4, role: 'Usuário', setorId: '2' };

const de =
  (mapa: Record<number, string>) =>
  (id?: number | null) =>
    id ? (mapa[id] ?? `#${id}`) : '—';
const nomes: Nomes = {
  bem: de({ 1: 'Mesa', 2: 'Cadeira', 7: 'Impressora' }),
  serie: (id) => (id === 2 ? 'SN-22' : ''),
  setor: de({ 1: 'Oficina', 2: 'Escritório' }),
  pessoa: de({ 1: 'ana', 2: 'beto' }),
};
const t = (id: number, resto: Partial<Transferencia> = {}): Transferencia => ({
  id,
  patrimonio_id: 1,
  setor_origem_id: 1,
  setor_destino_id: 1,
  responsavel_origem_id: 1,
  responsavel_destino_id: 1,
  efetivada: false,
  motivo: 'Mudança',
  data_transferencia: '2026-12-10T12:00:00Z',
  ...resto,
});
const ids = (l: Transferencia[]) => l.map((x) => x.id);
const com = (lista: Transferencia[], f: Partial<FiltrosDeTransferencia>) =>
  ids(recortarTransferencias(lista, { ...filtrosPadraoT(adm), ...f }, nomes));

describe('transferências', () => {
  it('o filtro padrão segue o perfil', () => {
    expect(filtrosPadraoT(adm)).toMatchObject({ setor: 'todos', responsavel: 'todos' });
    expect(filtrosPadraoT(gestor)).toMatchObject({ setor: '2', responsavel: 'todos' });
    expect(filtrosPadraoT({ ...gestor, setorId: '' }).setor).toBe('todos');
    expect(filtrosPadraoT(comum)).toMatchObject({ setor: 'todos', responsavel: '4' });
  });

  it('diz de onde para onde; destino vazio pode ser cadastro excluído, então não afirma', () => {
    expect(deParaTexto(1, 2, nomes.setor)).toBe('Oficina → Escritório');
    expect(deParaTexto(1, null, nomes.setor)).toBe('Oficina (sem mudança registrada)');
    expect(deParaTexto(1, 1, nomes.setor)).toBe('Oficina (não muda)');
    expect(deParaTexto(null, 9, nomes.setor)).toBe('— → #9');
  });

  it('setor e responsável batem na origem ou no destino', () => {
    const lista = [
      t(1, { setor_origem_id: 2, responsavel_destino_id: 4 }),
      t(2, { setor_destino_id: 2, responsavel_origem_id: 4 }),
      t(3),
    ];
    expect(com(lista, { setor: '2' })).toEqual([1, 2]);
    expect(com(lista, { responsavel: '4' })).toEqual([1, 2]);
  });

  it('filtra por bem e por situação', () => {
    const lista = [t(1, { patrimonio_id: 7 }), t(2, { aprovado_por: 1 }), t(3, { motivo_rejeicao: 'x' })];
    expect(com(lista, { patrimonio: '7' })).toEqual([1]);
    expect(com(lista, { status: 'aprovada' })).toEqual([2]);
    expect(com(lista, { status: 'rejeitada' })).toEqual([3]);
  });

  it('o período inclui o último dia até o fim, no fuso daqui', () => {
    const noite = t(1, { data_transferencia: '2026-12-24T01:00:00Z' });
    const lista = [noite, t(2, { data_transferencia: undefined })];
    expect(com(lista, { de: '2026-12-23', ate: '2026-12-23' })).toEqual([1]);
    expect(com(lista, { de: '2026-12-24' })).toEqual([]);
  });

  it('a busca acha por ID, nome e série do bem, setor e motivo, sem ligar para acento', () => {
    const lista = [
      t(1, { patrimonio_id: 7 }),
      t(2, { patrimonio_id: 2 }),
      t(3, { setor_destino_id: 2 }),
      t(4, { motivo: undefined }),
    ];
    expect(com(lista, { busca: '0007' })).toEqual([1]);
    expect(com(lista, { busca: 'impress' })).toEqual([1]);
    expect(com(lista, { busca: 'sn-22' })).toEqual([2]);
    expect(com(lista, { busca: 'escritorio' })).toEqual([3]);
    expect(com(lista, { busca: 'mudanca' })).toEqual([1, 2, 3]);
  });

  it('ordena, com o ID no desempate', () => {
    const lista = [t(1), t(2, { patrimonio_id: 2 }), t(3)];
    const por = (campo: 'id' | 'patrimonio' | 'data' | 'status', direcao: 'asc' | 'desc') =>
      ids(ordenarTransferencias(lista, { campo, direcao }, nomes));
    expect(por('id', 'desc')).toEqual([3, 2, 1]);
    expect(por('patrimonio', 'asc')).toEqual([2, 1, 3]);
    expect(por('data', 'desc')).toEqual([1, 2, 3]);
  });

  it('conta pelo mês da decisão, não do pedido', () => {
    const antes = { criado_em: '2026-11-10T12:00:00Z', data_aprovacao: '2026-12-05T12:00:00Z' };
    const lista = [
      t(1, { ...antes, aprovado_por: 1 }),
      t(2, { ...antes, aprovado_por: 1, efetivada: true }),
      t(3, { ...antes, motivo_rejeicao: 'x' }),
      t(4, { criado_em: '2026-12-05T12:00:00Z' }),
      t(5, { aprovado_por: 1, data_aprovacao: '2026-11-05T12:00:00Z' }),
    ];
    expect(contarTransferencias(lista, new Date(2026, 11, 23))).toEqual({
      total: 5,
      pendentes: 1,
      aprovadasNoMes: 2,
      rejeitadasNoMes: 1,
    });
  });

  it('o Excel tem as 15 colunas de sempre', () => {
    const [linha] = linhasDoExcelT(
      [
        t(5, {
          patrimonio_id: 9,
          setor_destino_id: undefined,
          motivo_rejeicao: 'Sala cheia',
          data_aprovacao: '2026-12-12T12:00:00Z',
        }),
      ],
      nomes,
    );
    expect(linha).toEqual({
      ID: 5,
      Patrimônio: '#9',
      'Setor Origem': 'Oficina',
      'Setor Destino': 'N/A',
      'Responsável Origem': 'ana',
      'Responsável Destino': 'ana',
      Solicitante: 'N/A',
      'Data Solicitação': '10/12/2026',
      Status: 'Rejeitada',
      Aprovador: '-',
      'Data Aprovação': '12/12/2026',
      'Data Efetivação': 'N/A',
      Motivo: 'Mudança',
      'Motivo Rejeição': 'Sala cheia',
      Observações: '-',
    });
    expect(Object.keys(linha)).toHaveLength(15);
  });
});
