import type { Barra } from '../../lib/painel';
import { Card } from '../ui';

interface Props {
  titulo: string;
  itens: Barra[];
  formatar: (valor: number) => string;
}

/** Gráfico de barras com o nome e o valor escritos: nada depende de cor ou de passar o mouse. */
export function Barras({ titulo, itens, formatar }: Props) {
  const maior = Math.max(...itens.map((i) => i.valor));
  return (
    <Card padding="none" className="p-4 sm:p-5">
      <section>
        <h2 className="mb-4 text-sm font-semibold text-conteudo-heading">{titulo}</h2>
        {itens.length === 0 ? (
          <p className="text-sm text-conteudo-muted">Sem dados para exibir.</p>
        ) : (
          <ul className="space-y-3 text-sm">
            {itens.map(({ chave, nome, valor }) => (
              <li key={chave}>
                <div className="mb-1 flex items-baseline justify-between gap-3">
                  <span className="min-w-0 break-words text-conteudo">{nome}</span>
                  <span className="shrink-0 font-medium tabular-nums text-conteudo-heading">
                    {formatar(valor)}
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="h-2 min-w-1 rounded-r bg-chart-1"
                  style={{ width: `${(valor / maior) * 100}%` }}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}
