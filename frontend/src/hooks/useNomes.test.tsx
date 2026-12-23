import { afterEach, expect, it, vi } from 'vitest';
import { montar } from '../test/montar';

vi.mock('../context/PatrimoniosContext', () => ({
  usePatrimonios: () => ({
    patrimonios: [{ id: 1, nome: 'Mesa', numero_serie: 'SN-1' }, { id: 2, nome: 'Cadeira' }],
    setores: [{ id: 1, nome: 'Oficina' }],
    categorias: [{ id: 1, nome: 'Móveis' }],
    usuarios: [{ id: 1, username: 'ana' }],
  }),
}));

import { useNomes } from './useNomes';

let nomes: ReturnType<typeof useNomes>;
let desmontar = () => {};
afterEach(() => desmontar());

it('acha pelo ID; apagado vira #id e vazio vira travessão', async () => {
  const Sonda = () => {
    nomes = useNomes();
    return null;
  };
  desmontar = (await montar(<Sonda />)).desmontar;
  expect([nomes.bem(1), nomes.setor(1), nomes.pessoa(1)]).toEqual(['Mesa', 'Oficina', 'ana']);
  expect([nomes.bem(9), nomes.setor(9), nomes.pessoa(9)]).toEqual(['#9', '#9', '#9']);
  expect([nomes.bem(null), nomes.setor(undefined), nomes.pessoa(null)]).toEqual(['—', '—', '—']);
  expect([1, 9, null].map(nomes.categoria)).toEqual(['Móveis', '#9', '—']);
  expect([nomes.serie(1), nomes.serie(2), nomes.serie(9)]).toEqual(['SN-1', '', '']);
});
