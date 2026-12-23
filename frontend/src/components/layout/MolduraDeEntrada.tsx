import type { ReactNode } from 'react';
import { ArrowLeftRight, ClipboardCheck, MapPin } from 'lucide-react';
import logo from '../../assets/logo.png';

const DESTAQUES = [
  {
    icone: MapPin,
    titulo: 'Bens sempre localizados',
    texto: 'Quem está com cada bem e em que setor.',
  },
  {
    icone: ArrowLeftRight,
    titulo: 'Movimentações com aprovação',
    texto: 'Transferências e baixas registradas do pedido à conclusão.',
  },
  {
    icone: ClipboardCheck,
    titulo: 'Inventário conferido',
    texto: 'Cada item com situação, data e responsável.',
  },
];

interface MolduraDeEntradaProps {
  titulo: string;
  subtitulo?: string;
  children: ReactNode;
}

/**
 * Login e volta da Microsoft, no modelo do HelpHS. O fundo é escuro nos dois
 * temas: a classe `dark` faz os tokens do tema escuro valerem daqui para dentro.
 */
export function MolduraDeEntrada({ titulo, subtitulo, children }: MolduraDeEntradaProps) {
  return (
    <div className="dark flex min-h-screen bg-surface-base text-conteudo">
      <div className="relative hidden flex-col justify-between overflow-hidden px-14 py-12 lg:flex lg:w-3/5">
        <div className="pointer-events-none absolute -right-32 -top-32 h-[500px] w-[500px] rounded-full bg-primary/20 blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-[400px] w-[400px] rounded-full bg-primary/10 blur-[100px]" />

        <img
          src={logo}
          alt="Health &amp; Safety"
          className="relative h-14 w-auto self-start object-contain"
        />

        <div className="relative space-y-10">
          <div className="space-y-4">
            <p className="text-sm font-semibold text-conteudo-link">ControlHS</p>
            <h2 className="max-w-lg text-4xl font-bold leading-tight text-conteudo-heading">
              O patrimônio da Health &amp; Safety num lugar só
            </h2>
            <p className="max-w-md text-base leading-relaxed text-conteudo-muted">
              Cadastro, transferências, baixas e inventário dos bens da empresa.
            </p>
          </div>

          <ul className="space-y-5">
            {DESTAQUES.map(({ icone: Icone, titulo: nome, texto }) => (
              <li key={nome} className="flex items-start gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-action-tint text-action">
                  <Icone size={20} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-conteudo-heading">{nome}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-conteudo-muted">{texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-conteudo-muted">
          © {new Date().getFullYear()} ControlHS. Health &amp; Safety Tech.
        </p>
      </div>

      <main className="flex flex-1 flex-col items-center justify-center bg-surface px-6 py-12 lg:w-2/5">
        <div className="w-full max-w-sm space-y-8">
          <img
            src={logo}
            alt="Health &amp; Safety"
            className="mx-auto h-12 w-auto object-contain lg:hidden"
          />
          <div className="space-y-1 text-center lg:text-left">
            <h1 className="text-2xl font-bold text-conteudo-heading">{titulo}</h1>
            {subtitulo && <p className="text-sm text-conteudo-muted">{subtitulo}</p>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
