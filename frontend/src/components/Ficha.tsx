import type { ReactNode } from 'react';

/** Bloco de rótulo e valor das janelas de pedido. Linha sem valor não aparece. */
export function Ficha({ titulo, linhas }: { titulo?: string; linhas: [string, ReactNode][] }) {
  return (
    <section className="space-y-2">
      {titulo && <h3 className="font-semibold text-conteudo-heading">{titulo}</h3>}
      <dl className="space-y-2 rounded-xl border border-borda bg-surface-elevated p-4">
        {linhas
          .filter(([, valor]) => valor)
          .map(([rotulo, valor]) => (
            <div key={rotulo} className="sm:flex sm:gap-3">
              <dt className="shrink-0 text-conteudo-muted sm:w-36">{rotulo}</dt>
              <dd className="min-w-0 whitespace-pre-line break-words">{valor}</dd>
            </div>
          ))}
      </dl>
    </section>
  );
}
