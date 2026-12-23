import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Pendencia } from '../../lib/pendencias';
import { Carregando } from '../Carregando';
import { Alert, Button, Card } from '../ui';

interface Props {
  itens: Pendencia[];
  carregando: boolean;
  erro: string | null;
  aoTentar: () => void;
}

/** O que espera a pessoa. Cada linha abre a lista já filtrada. */
export function Pendencias({ itens, carregando, erro, aoTentar }: Props) {
  return (
    <Card padding="none" className="overflow-hidden">
      <section>
        <h2 className="px-4 pb-2 pt-4 text-sm font-semibold text-conteudo-heading sm:px-5">
          Pendências
        </h2>
        {erro ? (
          // Sem os dados, "Nenhuma pendência" seria mentira.
          <div className="px-4 pb-4 sm:px-5">
            <Alert variant="danger">
              <p>{erro}</p>
              <Button size="sm" variant="secondary" className="mt-3" onClick={aoTentar}>
                Tentar novamente
              </Button>
            </Alert>
          </div>
        ) : carregando ? (
          <div className="py-4">
            <Carregando />
          </div>
        ) : itens.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-conteudo-muted sm:px-5">Nenhuma pendência.</p>
        ) : (
          <ul className="divide-y divide-borda border-t border-borda">
            {itens.map((p) => (
              <li key={p.chave}>
                <Link
                  to={p.para}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-conteudo transition-colors hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-action sm:px-5"
                >
                  {p.texto}
                  <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-conteudo-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}
