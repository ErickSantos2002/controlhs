import { describe, it, expect } from 'vitest';
import type { InventarioComItens } from '../types/inventarios.types';
import { dadosDoRelatorio, montarRelatorio } from './relatorioDeInventario';

const nomes = { setor: () => 'Oficina', categoria: () => 'Móveis', pessoa: () => 'ana' };
const item = (patrimonio_id: number, resto = {}) => ({
  id: patrimonio_id * 10,
  patrimonio_id,
  situacao: 'encontrado',
  observacoes: null,
  patrimonio: { id: patrimonio_id, nome: `Bem ${patrimonio_id}`, numero_serie: `SN${patrimonio_id}` },
  ...resto,
});
const inventario = (resto = {}) =>
  ({
    id: 3,
    titulo: 'Oficina 2026',
    descricao: 'Bancada e sala',
    tipo: 'por_setor',
    filtro_setor_id: 1,
    status: 'concluido',
    responsavel_id: 1,
    data_inicio: '2026-03-10T15:00:00Z',
    data_fim: '2026-03-12T15:00:00Z',
    itens: [
      item(20, { situacao: 'divergencia', observacoes: 'Outra sala' }),
      item(3, { situacao: 'pendente', patrimonio: null }),
    ],
    ...resto,
  }) as unknown as InventarioComItens;

describe('dadosDoRelatorio', () => {
  it('traz as informações na ordem, com o setor', () => {
    const { informacoes } = dadosDoRelatorio(inventario(), nomes);
    expect(informacoes.map(([rotulo]) => rotulo)).toEqual([
      'Título',
      'Descrição',
      'Tipo',
      'Status',
      'Responsável',
      'Início',
      'Fim',
    ]);
    expect(Object.fromEntries(informacoes)).toMatchObject({
      Título: 'Oficina 2026',
      Tipo: 'Por setor: Oficina',
      Status: 'Concluído',
      Responsável: 'ana',
    });
  });

  it('sem descrição nem fim, as linhas não aparecem', () => {
    const { informacoes } = dadosDoRelatorio(inventario({ descricao: null, data_fim: null }), nomes);
    expect(informacoes.map(([r]) => r)).not.toContain('Descrição');
    expect(informacoes.map(([r]) => r)).not.toContain('Fim');
  });

  it('conta os itens e os lista pelo ID do bem, com a situação em português', () => {
    const { numeros, itens } = dadosDoRelatorio(inventario(), nomes);
    expect(numeros).toEqual([
      ['Total de itens', '2'],
      ['Encontrados', '0'],
      ['Não encontrados', '0'],
      ['Divergências', '1'],
      ['Conferidos', '0'],
      ['Pendentes', '1'],
    ]);
    expect(itens).toEqual([
      ['#0003', '—', '—', 'Pendente', '—'],
      ['#0020', 'Bem 20', 'SN20', 'Divergência', 'Outra sala'],
    ]);
  });

  it('o nome do arquivo não leva o que o Windows recusa nem fica enorme', () => {
    const arquivo = (titulo: string) => dadosDoRelatorio(inventario({ titulo }), nomes).arquivo;
    expect(arquivo('Oficina 2026')).toBe('inventario_3_Oficina_2026.pdf');
    expect(arquivo('Sala 1/2: "térreo"')).toBe('inventario_3_Sala_1_2_térreo.pdf');
    expect(arquivo('x'.repeat(200)).length).toBeLessThan(100);
  });
});

it('gera o PDF com todas as páginas numeradas, e abre mesmo sem item', async () => {
  const escrito = async (inv: InventarioComItens) => (await montarRelatorio(inv, nomes)).output();
  const itens = Array.from({ length: 120 }, (_, i) => item(i + 1));
  const longo = await escrito(inventario({ itens, titulo: 'y'.repeat(200) }));
  expect(longo).toMatch(/gina 1 de [2-9]\)/);
  expect(longo).toContain('(#0120)');
  // O título longo quebra: nenhuma linha leva as 200 letras.
  expect(longo).not.toContain('y'.repeat(150));
  const vazio = await escrito(inventario({ itens: [] }));
  expect(vazio).toMatch(/gina 1 de 1\)/);
  expect(vazio).toContain('rio n');
});
