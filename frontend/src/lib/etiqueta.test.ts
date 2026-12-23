import { it, expect } from 'vitest';
import type { Patrimonio } from '../types/patrimonios.types';
import { dadosDaEtiqueta } from './etiqueta';

// As etiquetas já coladas nos bens têm quatro dígitos: não pode mudar.
it('imprime o mesmo código das etiquetas já coladas', () => {
  expect(dadosDaEtiqueta({ id: 1, nome: 'Mesa L/2' } as Patrimonio)).toEqual({
    codigo: '0001',
    texto: 'ID: 0001',
    arquivo: 'adesivo_patrimonio_0001_Mesa_L_2.png',
  });
});
