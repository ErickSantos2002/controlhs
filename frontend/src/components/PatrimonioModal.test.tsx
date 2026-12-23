import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { act } from 'react';
import { assentar, montar } from '../test/montar';
import { botao, campo, clicar, digitar, escolher, texto } from '../test/tela';
import type { Patrimonio } from '../types/patrimonios.types';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
const createPatrimonio = vi.fn();
const updatePatrimonio = vi.fn();
vi.mock('../context/PatrimoniosContext', () => ({
  usePatrimonios: () => ({
    categorias: [{ id: 1, nome: 'Móveis' }],
    setores: [{ id: 2, nome: 'Oficina' }],
    usuarios: [{ id: 3, username: 'fulano' }],
    createPatrimonio,
    updatePatrimonio,
  }),
}));

import { PatrimonioModal } from './PatrimonioModal';

const bem: Patrimonio = {
  id: 7,
  nome: 'Mesa',
  descricao: 'de canto',
  numero_serie: 'S1',
  categoria_id: 1,
  setor_id: 2,
  responsavel_id: 3,
  data_aquisicao: '2024-01-10',
  valor_aquisicao: 100,
  valor_atual: 50,
  status: 'manutencao',
};
const aoSalvar = vi.fn();
const aoFechar = vi.fn();
let desmontar = () => {};

async function abrir(b: Patrimonio | null = null) {
  desmontar = (
    await montar(<PatrimonioModal aberto bem={b} aoFechar={aoFechar} aoSalvar={aoSalvar} />)
  ).desmontar;
}
async function preencher() {
  await digitar('Nome *', 'Cadeira');
  await escolher('Categoria *', 'Móveis');
  await escolher('Setor *', 'Oficina');
  await escolher('Responsável *', 'fulano');
  await digitar('Data de aquisição *', '2024-05-02');
  await digitar('Valor de aquisição (R$) *', '200');
  await digitar('Valor atual (R$) *', '150.5');
}

beforeEach(() => vi.resetAllMocks());
afterEach(() => desmontar());

describe('janela do patrimônio', () => {
  it('vazia, aponta cada obrigatório e não grava', async () => {
    await abrir();
    await clicar('Cadastrar');
    for (const m of [
      'Nome é obrigatório',
      'Categoria é obrigatória',
      'Setor é obrigatório',
      'Responsável é obrigatório',
      'Data de aquisição é obrigatória',
      'Valor de aquisição deve ser maior que zero',
      'Valor atual é obrigatório e deve ser maior ou igual a zero',
    ])
      expect(texto()).toContain(m);
    expect(createPatrimonio).not.toHaveBeenCalled();
  });

  it('cadastra com os tipos que a API espera', async () => {
    createPatrimonio.mockResolvedValue({ ...bem, id: 8 });
    await abrir();
    await preencher();
    await clicar('Cadastrar');
    expect(createPatrimonio).toHaveBeenCalledWith({
      nome: 'Cadeira',
      descricao: '',
      numero_serie: '',
      status: 'ativo',
      categoria_id: 1,
      setor_id: 2,
      responsavel_id: 3,
      data_aquisicao: '2024-05-02',
      valor_aquisicao: 200,
      valor_atual: 150.5,
    });
    expect(aoSalvar).toHaveBeenCalledWith(expect.objectContaining({ id: 8 }));
  });

  it.each([
    ['Nome *', 'ab', 'Nome deve ter no mínimo 3 caracteres'],
    ['Data de aquisição *', '2999-01-01', 'Data de aquisição não pode ser futura'],
    ['Valor de aquisição (R$) *', '0', 'Valor de aquisição deve ser maior que zero'],
    ['Valor atual (R$) *', '201', 'Valor atual não pode ser maior que o valor de aquisição'],
    ['Valor atual (R$) *', '-1', 'Valor atual é obrigatório e deve ser maior ou igual a zero'],
    ['Descrição', 'x'.repeat(501), 'Descrição deve ter no máximo 500 caracteres'],
  ])('%s com valor ruim é recusado', async (rotulo, valor, mensagem) => {
    await abrir();
    await preencher();
    await digitar(rotulo, valor);
    await clicar('Cadastrar');
    expect(texto()).toContain(mensagem);
    expect(createPatrimonio).not.toHaveBeenCalled();
  });

  it('valor atual zero é aceito', async () => {
    createPatrimonio.mockResolvedValue(bem);
    await abrir();
    await preencher();
    await digitar('Valor atual (R$) *', '0');
    await clicar('Cadastrar');
    expect(createPatrimonio).toHaveBeenCalledWith(expect.objectContaining({ valor_atual: 0 }));
  });

  it('editar vem preenchido e grava no bem certo', async () => {
    updatePatrimonio.mockResolvedValue(bem);
    await abrir(bem);
    expect(campo('Nome *').value).toBe('Mesa');
    expect(texto()).toContain('Em manutenção');
    expect(texto()).toContain('fulano');
    await digitar('Nome *', 'Mesa nova');
    await clicar('Salvar');
    // Só o que mudou: o resto pode ter sido alterado por outra pessoa enquanto
    // a janela estava aberta, e regravar o valor antigo desfaria isso.
    expect(updatePatrimonio).toHaveBeenCalledWith(7, { nome: 'Mesa nova' });
  });

  it('editar um bem sem descrição nem série não grava esses campos', async () => {
    updatePatrimonio.mockResolvedValue(bem);
    await abrir({ ...bem, descricao: undefined, numero_serie: undefined });
    await digitar('Valor atual (R$) *', '40');
    await clicar('Salvar');
    expect(updatePatrimonio).toHaveBeenCalledWith(7, { valor_atual: 40 });
  });

  it('salvar sem mudar nada só fecha', async () => {
    await abrir(bem);
    await clicar('Salvar');
    expect(updatePatrimonio).not.toHaveBeenCalled();
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('erro da API aparece e o que foi digitado fica', async () => {
    createPatrimonio.mockRejectedValue({ response: { data: { detail: 'Série repetida' } } });
    await abrir();
    await preencher();
    await clicar('Cadastrar');
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Série repetida');
    expect(campo('Nome *').value).toBe('Cadeira');
    expect(aoSalvar).not.toHaveBeenCalled();
  });

  it('gravando, não grava duas vezes nem fecha', async () => {
    let soltar!: (b: Patrimonio) => void;
    createPatrimonio.mockReturnValue(new Promise((r) => (soltar = r)));
    await abrir();
    await preencher();
    await clicar('Cadastrar');
    const form = document.querySelector('form')!;
    await act(async () => void form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(createPatrimonio).toHaveBeenCalledTimes(1);
    await clicar(botao('Fechar'));
    expect(aoFechar).not.toHaveBeenCalled();
    await act(async () => soltar(bem));
    await assentar();
    expect(aoSalvar).toHaveBeenCalledTimes(1);
  });
});
