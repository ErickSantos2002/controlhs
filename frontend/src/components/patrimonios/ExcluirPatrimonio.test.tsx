import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { montar } from '../../test/montar';
import { clicar, texto } from '../../test/tela';
import type { Patrimonio } from '../../types/patrimonios.types';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
const deletePatrimonio = vi.fn();
const recarregarT = vi.fn();
const recarregarB = vi.fn();
let transferencias: { patrimonio_id: number }[] = [];
vi.mock('../../context/PatrimoniosContext', () => ({ usePatrimonios: () => ({ deletePatrimonio }) }));
vi.mock('../../context/TransferenciasContext', () => ({
  useTransferencias: () => ({ transferencias, refreshData: recarregarT }),
}));
vi.mock('../../context/BaixasContext', () => ({ useBaixas: () => ({ refreshData: recarregarB }) }));

import { ExcluirPatrimonio } from './ExcluirPatrimonio';

const bem = { id: 1, nome: 'Mesa' } as Patrimonio;
const aoExcluir = vi.fn();
const aoFechar = vi.fn();
let desmontar = () => {};
const abrir = async () => {
  desmontar = (await montar(<ExcluirPatrimonio bem={bem} aoFechar={aoFechar} aoExcluir={aoExcluir} />))
    .desmontar;
};
beforeEach(() => {
  vi.resetAllMocks();
  transferencias = [{ patrimonio_id: 2 }];
});
afterEach(() => desmontar());

describe('excluir patrimônio', () => {
  it('diz qual bem e o que vai junto', async () => {
    await abrir();
    expect(texto()).toContain('Excluir "Mesa" (#0001)?');
    expect(texto()).toContain('Os anexos, as baixas e os itens de inventário');
    expect(texto()).not.toContain('registre uma baixa');
  });
  it('com transferência, avisa que o sistema não deixa', async () => {
    transferencias = [{ patrimonio_id: 1 }];
    await abrir();
    expect(texto()).toContain('Este bem tem 1 transferência registrada');
    expect(texto()).toContain('registre uma baixa');
  });
  it('excluiu: avisa quem chamou e atualiza as movimentações', async () => {
    deletePatrimonio.mockResolvedValue(undefined);
    await abrir();
    await clicar('Excluir patrimônio');
    expect(deletePatrimonio).toHaveBeenCalledWith(1);
    expect(aoExcluir).toHaveBeenCalledTimes(1);
    expect(recarregarT).toHaveBeenCalled();
    expect(recarregarB).toHaveBeenCalled();
  });
  it('falhou: a janela fica, com o motivo', async () => {
    deletePatrimonio.mockRejectedValue(new Error('500'));
    await abrir();
    await clicar('Excluir patrimônio');
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível excluir o bem.',
    );
    expect(aoExcluir).not.toHaveBeenCalled();
    expect(aoFechar).not.toHaveBeenCalled();
  });
});
