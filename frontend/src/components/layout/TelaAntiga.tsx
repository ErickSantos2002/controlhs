import type { ReactNode } from 'react';

/**
 * Moldura das telas que ainda não passaram pelo redesign. Some na etapa 8.
 *
 * Cobre o espaçamento do `<main>` (que é `relative`), dá altura real a quem usa
 * `h-full` e devolve o tamanho de texto e o fundo que essas telas esperam.
 *
 * Sem `z-index` de propósito: ele prenderia as janelas da tela aqui dentro, e
 * elas abririam atrás do menu e do topo.
 */
export function TelaAntiga({ children }: { children: ReactNode }) {
  return (
    <div
      data-tela-antiga
      className="absolute inset-0 overflow-auto bg-gray-100 text-base text-gray-900 dark:bg-darkGray dark:text-lightGray"
    >
      {children}
    </div>
  );
}
