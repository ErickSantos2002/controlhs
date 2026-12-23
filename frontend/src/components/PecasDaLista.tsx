import type { ReactNode } from 'react';
import { Carregando } from './Carregando';
import { Alert, Button } from './ui';

/** Coluna de ações presa à direita quando a tabela rola. */
export const FIXA = 'sticky right-0 bg-surface';

/** Faixa baixa com os números da lista. */
export function Numeros({ rotulo, itens }: { rotulo: string; itens: [string, string][] }) {
  return (
    <dl
      aria-label={rotulo}
      className="flex flex-wrap gap-x-8 gap-y-2 rounded-xl border border-borda bg-surface px-4 py-3 text-sm"
    >
      {itens.map(([nome, valor]) => (
        <div key={nome} className="flex gap-2">
          <dt className="text-conteudo-muted">{nome}</dt>
          <dd className="font-semibold tabular-nums text-conteudo-heading">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Botão só de ícone, na linha da tabela. */
export function AcaoDaLinha({
  rotulo,
  icone,
  aoClicar,
}: {
  rotulo: string;
  icone: ReactNode;
  aoClicar: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      onClick={aoClicar}
      className="flex h-9 w-9 items-center justify-center rounded-lg text-conteudo-muted transition-colors hover:bg-surface sm:h-8 sm:w-8 hover:text-conteudo-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
    >
      {icone}
    </button>
  );
}

interface EstadoDaListaProps {
  erro: string | null;
  carregando: boolean;
  /** Frase de lista vazia; nula quando há o que mostrar. */
  vazio: string | null;
  aoTentar: () => void;
  /** Aparece também com a lista vazia. */
  numeros?: ReactNode;
  children: ReactNode;
}

/** Erro, carregando, vazio ou a lista. */
export function EstadoDaLista({
  erro,
  carregando,
  vazio,
  aoTentar,
  numeros,
  children,
}: EstadoDaListaProps) {
  if (erro)
    return (
      <Alert variant="danger">
        <p>{erro}</p>
        <Button size="sm" variant="secondary" className="mt-3" onClick={aoTentar}>
          Tentar novamente
        </Button>
      </Alert>
    );
  if (carregando)
    return (
      <div className="py-16">
        <Carregando />
      </div>
    );
  return (
    <>
      {numeros}
      {vazio ? (
        <p className="rounded-xl border border-dashed border-borda-control p-10 text-center text-sm text-conteudo-muted">
          {vazio}
        </p>
      ) : (
        children
      )}
    </>
  );
}
