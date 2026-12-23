import { act } from 'react';
import { afterEach, it, expect, vi } from 'vitest';
import { montar } from '../test/montar';
import { ConfirmDialog } from './ConfirmDialog';

let desmontar = () => {};
afterEach(() => desmontar());

const aoConfirmar = vi.fn();
const aoFechar = vi.fn();
async function abrir(props = {}) {
  vi.clearAllMocks();
  desmontar = (
    await montar(
      <ConfirmDialog
        aberto
        titulo="Cancelar inventário?"
        rotuloConfirmar="Cancelar inventário"
        rotuloCancelar="Voltar"
        aoConfirmar={aoConfirmar}
        aoFechar={aoFechar}
        {...props}
      >
        Não dá para desfazer.
      </ConfirmDialog>,
    )
  ).desmontar;
}
const botao = (nome: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
    (b) => (b.getAttribute('aria-label') ?? b.textContent) === nome,
  )!;
const escape = () =>
  act(async () => void document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));

it('confirma e volta', async () => {
  await abrir();
  expect(document.querySelector('[role="dialog"]')!.textContent).toContain('Não dá para desfazer.');
  await act(async () => botao('Cancelar inventário').click());
  expect(aoConfirmar).toHaveBeenCalledTimes(1);
  await act(async () => botao('Voltar').click());
  await escape();
  expect(aoFechar).toHaveBeenCalledTimes(2);
});

it('ocupado, não fecha nem confirma de novo', async () => {
  await abrir({ ocupado: true });
  expect(botao('Cancelar inventário').disabled).toBe(true);
  expect(botao('Voltar').disabled).toBe(true);
  await escape();
  await act(async () => botao('Fechar').click());
  expect(aoFechar).not.toHaveBeenCalled();
});
