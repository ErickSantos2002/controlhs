import { Spinner } from './ui';

/** Página ou sessão carregando. */
export function Carregando({ telaInteira = false }: { telaInteira?: boolean }) {
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-3 text-sm text-conteudo-muted ${
        telaInteira ? 'min-h-screen' : 'min-h-full'
      }`}
    >
      <Spinner aria-hidden="true" />
      Carregando…
    </div>
  );
}
