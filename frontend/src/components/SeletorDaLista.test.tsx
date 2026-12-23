import { act, useState } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { montar } from '../test/montar';
import { escolher, seletor } from '../test/tela';
import { SeletorDaLista } from './SeletorDaLista';

const aoMudar = vi.fn();
let desmontar = () => {};
async function abrir(inicial?: number, variante?: 'form' | 'filter') {
  function Raiz() {
    const [valor, setValor] = useState(inicial);
    return (
      <SeletorDaLista
        rotulo="Categoria"
        vazio="Todas"
        variante={variante}
        itens={[
          { id: 1, nome: 'Móveis' },
          { id: 2, nome: 'Notebook' },
        ]}
        valor={valor}
        aoMudar={(v) => {
          aoMudar(v);
          setValor(v);
        }}
      />
    );
  }
  desmontar = (await montar(<Raiz />)).desmontar;
}
const teclar = (key: string) =>
  act(async () =>
    void document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    ),
  );

beforeEach(() => vi.resetAllMocks());
afterEach(() => desmontar());

describe('seletor de lista', () => {
  it.each(['form', 'filter'] as const)('%s: digitar e dar Enter escolhe, e o foco fica no campo', async (v) => {
    await abrir(1, v);
    seletor('Categoria').focus();
    await teclar('Enter');
    for (const letra of 'note') await teclar(letra);
    await teclar('Enter');
    expect(aoMudar.mock.calls).toEqual([[2]]);
    expect(document.activeElement).toBe(seletor('Categoria'));
  });

  it('a linha vazia limpa', async () => {
    await abrir(1);
    await escolher('Categoria', 'Todas');
    expect(aoMudar.mock.calls).toEqual([[undefined]]);
  });

  it('o que saiu do cadastro aparece pelo número', async () => {
    await abrir(77);
    expect(seletor('Categoria').textContent).toContain('#77');
  });
});
