import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import axios, { type InternalAxiosRequestConfig } from 'axios';

/**
 * A API devolve o ID do bem como texto de quatro dígitos ("0007"), e o
 * `patrimonio_id` das movimentações como número. O front só conhece número.
 */
let respostas: Record<string, unknown> = {};
let pedidos: string[] = [];

axios.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
  const chave = `${config.method} ${config.url}`;
  pedidos.push(chave);
  return { data: respostas[chave], status: 200, statusText: 'OK', headers: {}, config };
};
const api = await import('./controlapi');

beforeEach(() => {
  pedidos = [];
  respostas = {
    'get /patrimonios/': [{ id: '0007', nome: 'x' }],
    'get /patrimonios/7': { id: '0007', nome: 'x' },
    'post /patrimonios/': { id: '0008', nome: 'y' },
    'put /patrimonios/7': { id: '0007', nome: 'z' },
  };
});
afterEach(() => localStorage.clear());

describe('ID do bem', () => {
  it('chega como número na lista, no detalhe, ao criar e ao editar', async () => {
    expect((await api.listPatrimonios())[0].id).toBe(7);
    expect((await api.getPatrimonio(7)).id).toBe(7);
    expect((await api.createPatrimonio({ nome: 'y' })).id).toBe(8);
    expect(await api.updatePatrimonio(7, { nome: 'z' })).toEqual({ id: 7, nome: 'z' });
    expect(pedidos).toEqual([
      'get /patrimonios/',
      'get /patrimonios/7',
      'post /patrimonios/',
      'put /patrimonios/7',
    ]);
  });
});
