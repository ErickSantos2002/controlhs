import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import toast from 'react-hot-toast';
import { montar } from '../test/montar';
import { botao, campo, clicar, digitar, escolher, seletor, texto } from '../test/tela';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
const createBaixa = vi.fn();
const baixas = [
  { id: 1, patrimonio_id: 2, tipo: 'perda', motivo: 'x' },
  { id: 2, patrimonio_id: 1, tipo: 'perda', motivo: 'x', rejeitado_por: 1 },
];
vi.mock('../context/BaixasContext', () => ({ useBaixas: () => ({ baixas, createBaixa }) }));
const patrimonios = [
  { id: 1, nome: 'Mesa', numero_serie: 'SN-1', status: 'ativo' },
  { id: 2, nome: 'Cadeira', status: 'ativo' },
  { id: 3, nome: 'Furadeira', status: 'baixado' },
];
vi.mock('../context/PatrimoniosContext', () => ({ usePatrimonios: () => ({ patrimonios }) }));

import BaixaModal from './BaixaModal';

const aoFechar = vi.fn();
let desmontar = () => {};
beforeEach(async () => {
  vi.resetAllMocks();
  desmontar = (await montar(<BaixaModal aberto aoFechar={aoFechar} />)).desmontar;
});
afterEach(() => desmontar());

describe('nova baixa', () => {
  it('bem já baixado não aparece', async () => {
    await clicar(seletor('Patrimônio *'));
    const lidas = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim());
    expect(lidas).toEqual(['Selecione…', 'Cadeira', 'Mesa (SN-1)']);
  });

  it('bem e motivo são obrigatórios, cada erro no seu campo', async () => {
    await digitar('Motivo *', '   ');
    await clicar('Solicitar baixa');
    expect(texto()).toContain('Selecione um patrimônio');
    expect(texto()).toContain('O motivo é obrigatório');
    expect(campo('Motivo *').getAttribute('aria-invalid')).toBe('true');
    expect(createBaixa).not.toHaveBeenCalled();
  });

  it('bem com baixa pendente é recusado com explicação', async () => {
    await escolher('Patrimônio *', 'Cadeira');
    await digitar('Motivo *', 'Quebrou');
    await clicar('Solicitar baixa');
    expect(texto()).toContain('Este patrimônio já possui uma baixa pendente');
    expect(createBaixa).not.toHaveBeenCalled();
  });

  const preencher = async () => {
    await escolher('Patrimônio *', 'Mesa (SN-1)');
    await escolher('Tipo de baixa *', 'Venda');
    await digitar('Motivo *', ' Vendida ');
  };

  it('grava uma vez e fecha com aviso', async () => {
    await preencher();
    const b = botao('Solicitar baixa');
    b.click();
    b.click();
    await clicar(document.body);
    expect(createBaixa.mock.calls).toEqual([[{ patrimonio_id: 1, tipo: 'venda', motivo: 'Vendida' }]]);
    expect(toast.success).toHaveBeenCalledOnce();
    expect(aoFechar).toHaveBeenCalledOnce();
  });

  it('a recusa da API fica na janela', async () => {
    createBaixa.mockRejectedValue({ response: { data: { detail: 'Este patrimônio já foi baixado.' } } });
    await preencher();
    await clicar('Solicitar baixa');
    expect(texto()).toContain('Este patrimônio já foi baixado.');
    expect(campo('Motivo *').value).toBe(' Vendida ');
    expect(aoFechar).not.toHaveBeenCalled();
  });
});
