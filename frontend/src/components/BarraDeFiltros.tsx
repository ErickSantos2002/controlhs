import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button, Input } from './ui';

interface BarraDeFiltrosProps {
  titulo: string;
  descricao?: string;
  busca: string;
  /** Chamada 300 ms depois da última tecla, ou na hora com Enter. */
  aoBuscar: (texto: string) => void;
  rotuloDaBusca: string;
  filtros: ReactNode;
  maisFiltros?: ReactNode;
  /** Quantos dos escondidos em "Mais filtros" estão ativos. */
  ativosEmMais: number;
  podeLimpar: boolean;
  aoLimpar: () => void;
  acoes: ReactNode;
}

/** Topo das telas de lista: título, ações, busca e filtros. */
export function BarraDeFiltros({
  titulo,
  descricao,
  busca,
  aoBuscar,
  rotuloDaBusca,
  filtros,
  maisFiltros,
  ativosEmMais,
  podeLimpar,
  aoLimpar,
  acoes,
}: BarraDeFiltrosProps) {
  const [texto, setTexto] = useState(busca);
  const [aberto, setAberto] = useState(false);
  const idMais = useId();
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** O que esta barra já avisou: se `busca` vier diferente, mudaram por fora. */
  const avisado = useRef(busca);
  const buscarAgora = useRef(aoBuscar);
  useLayoutEffect(() => {
    buscarAgora.current = aoBuscar;
  });

  useEffect(() => {
    if (busca === avisado.current) return;
    avisado.current = busca;
    clearTimeout(espera.current);
    setTexto(busca);
  }, [busca]);
  useEffect(() => () => clearTimeout(espera.current), []);

  const avisar = (novo: string) => {
    clearTimeout(espera.current);
    avisado.current = novo;
    buscarAgora.current(novo);
  };
  const digitar = (novo: string) => {
    setTexto(novo);
    clearTimeout(espera.current);
    espera.current = setTimeout(() => avisar(novo), 300);
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-conteudo-heading">{titulo}</h1>
          {descricao && <p className="mt-1 text-sm text-conteudo-muted">{descricao}</p>}
        </div>
        <div className="flex flex-wrap gap-2">{acoes}</div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <form
          role="search"
          className="w-full sm:w-72"
          onSubmit={(e) => {
            e.preventDefault();
            avisar(texto);
          }}
        >
          <Input
            type="search"
            aria-label={rotuloDaBusca}
            placeholder={rotuloDaBusca}
            autoComplete="off"
            className="max-sm:text-base"
            value={texto}
            onChange={(e) => digitar(e.target.value)}
          />
        </form>
        {filtros}
        {maisFiltros && (
          <Button
            variant="ghost"
            aria-expanded={aberto}
            aria-controls={idMais}
            onClick={() => setAberto(!aberto)}
          >
            Mais filtros{ativosEmMais > 0 && ` (${ativosEmMais})`}
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={aberto ? 'rotate-180 transition-transform' : 'transition-transform'}
            />
          </Button>
        )}
        {podeLimpar && (
          <Button
            variant="ghost"
            onClick={() => {
              clearTimeout(espera.current);
              avisado.current = '';
              setTexto('');
              aoLimpar();
            }}
          >
            Limpar
          </Button>
        )}
      </div>

      {maisFiltros && (
        <div
          id={idMais}
          hidden={!aberto}
          className={
            aberto ? 'flex flex-wrap items-end gap-3 rounded-xl border border-borda bg-surface p-4' : ''
          }
        >
          {aberto && maisFiltros}
        </div>
      )}
    </div>
  );
}
