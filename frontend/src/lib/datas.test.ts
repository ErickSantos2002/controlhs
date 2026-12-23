import { it, expect } from 'vitest';
process.env.TZ = 'America/Sao_Paulo';
import { dataEHora, dataPura } from './datas';

it('data pura não volta um dia por causa do fuso', () => {
  expect(new Date('2024-03-01').getDate()).toBe(29); // o defeito que ela evita
  expect(dataPura('2024-03-01')).toBe('01/03/2024');
});
it('data com hora usa o fuso de quem lê', () => {
  expect(dataEHora('2024-03-01T01:30:00Z')).toBe('29/02/2024, 22:30');
});
it.each([null, undefined, '', 'xx'])('%j vira travessão', (v) => {
  expect(dataPura(v)).toBe('—');
  expect(dataEHora(v)).toBe('—');
});
