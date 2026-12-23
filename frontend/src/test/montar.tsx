import { act, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Deixa promessas e efeitos pendentes terminarem. */
export const assentar = () => act(async () => new Promise<void>((r) => setTimeout(r, 0)));

/**
 * Desenha um elemento numa página jsdom de verdade (com foco, teclado e
 * portais). O projeto não usa biblioteca de renderização para testes.
 */
export async function montar(elemento: ReactElement) {
  const caixa = document.createElement('div');
  document.body.appendChild(caixa);
  const raiz = createRoot(caixa);
  await act(async () => raiz.render(elemento));
  await assentar();
  return {
    caixa,
    desmontar: () => {
      act(() => raiz.unmount());
      caixa.remove();
    },
  };
}
