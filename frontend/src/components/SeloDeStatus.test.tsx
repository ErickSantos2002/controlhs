import { afterEach, it, expect } from 'vitest';
import { montar } from '../test/montar';
import { SeloDeStatus } from './SeloDeStatus';

let desmontar = () => {};
afterEach(() => desmontar());

it.each([
  ['itemInventario', 'pendente', 'Pendente'],
  ['itemInventario', 'encontrado', 'Encontrado'],
  ['itemInventario', 'nao_encontrado', 'Não encontrado'],
  ['itemInventario', 'divergencia', 'Divergência'],
  ['itemInventario', 'conferido', 'Conferido'],
  ['inventario', 'em_andamento', 'Em andamento'],
  ['inventario', 'concluido', 'Concluído'],
  ['inventario', 'cancelado', 'Cancelado'],
  ['inventario', 'algo_novo', 'algo_novo'],
  ['patrimonio', 'ativo', 'Ativo'],
  ['patrimonio', 'manutencao', 'Em manutenção'],
  ['patrimonio', 'baixado', 'Baixado'],
  ['transferencia', 'pendente', 'Pendente'],
  ['transferencia', 'aprovada', 'Aprovada'],
  ['transferencia', 'concluida', 'Concluída'],
  ['transferencia', 'rejeitada', 'Rejeitada'],
  ['baixa', 'pendente', 'Pendente'],
  ['baixa', 'aprovada', 'Aprovada'],
  ['baixa', 'rejeitada', 'Rejeitada'],
] as const)('%s %s aparece como %s', async (dominio, status, rotulo) => {
  const r = await montar(<SeloDeStatus dominio={dominio} status={status} />);
  desmontar = r.desmontar;
  expect(r.caixa.textContent).toBe(rotulo);
});
