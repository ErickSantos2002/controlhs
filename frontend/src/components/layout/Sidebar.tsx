import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import logo from '../../assets/HS2.ico';
import { useAuth } from '../../hooks/useAuth';
import { gruposDoMenu } from '../../lib/navegacao';
import { cn } from '../../lib/utils';

interface SidebarProps {
  /** Só no computador: 72px, só ícones. */
  recolhida: boolean;
  /** Só no celular: o menu entra pela esquerda. */
  gavetaAberta: boolean;
  aoFecharGaveta: () => void;
}

export function Sidebar({ recolhida, gavetaAberta, aoFecharGaveta }: SidebarProps) {
  const { user } = useAuth();
  const navRef = useRef<HTMLElement>(null);
  const fecharRef = useRef(aoFecharGaveta);
  useEffect(() => {
    fecharRef.current = aoFecharGaveta;
  });

  // Aberta, a gaveta recebe o foco; fechada, ele volta para o botão que a abriu.
  useEffect(() => {
    if (!gavetaAberta) return;
    const anterior = document.activeElement as HTMLElement | null;
    navRef.current?.querySelector('a')?.focus();
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fecharRef.current();
    };
    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      anterior?.focus();
    };
  }, [gavetaAberta]);

  return (
    <>
      {gavetaAberta && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[35] bg-[color:var(--overlay)] md:hidden"
          onClick={aoFecharGaveta}
        />
      )}

      <aside
        id="menu-lateral"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-hidden border-r border-borda bg-surface',
          'transition-[width] duration-300 ease-in-out',
          'md:visible md:static md:z-auto md:translate-x-0',
          recolhida ? 'md:w-[72px]' : 'md:w-64',
          // `invisible` tira os links escondidos da ordem do teclado.
          gavetaAberta ? 'translate-x-0' : 'invisible -translate-x-full',
        )}
      >
        <div
          className={cn(
            'flex h-16 shrink-0 items-center gap-2.5 px-5',
            recolhida && 'md:justify-center md:px-0',
          )}
        >
          <img src={logo} alt="" className="h-6 w-6 object-contain" />
          <span className={cn('text-lg font-bold text-conteudo-heading', recolhida && 'md:hidden')}>
            ControlHS
          </span>
          <button
            type="button"
            onClick={aoFecharGaveta}
            aria-label="Fechar menu"
            className="-mr-2 ml-auto rounded-lg p-2 text-conteudo-muted transition-colors hover:bg-surface-elevated hover:text-conteudo-heading md:hidden"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <nav
          ref={navRef}
          aria-label="Navegação principal"
          className="flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-2 py-3"
        >
          {gruposDoMenu(user?.role).map((grupo) => (
            <div key={grupo.rotulo} role="group" aria-label={grupo.rotulo}>
              <p
                aria-hidden="true"
                className={cn(
                  'mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-conteudo-muted',
                  recolhida && 'md:hidden',
                )}
              >
                {grupo.rotulo}
              </p>
              {recolhida && (
                <div className="mx-auto mb-1 hidden w-6 border-t border-borda md:block" />
              )}

              <div className="space-y-0.5">
                {grupo.itens.map(({ rotulo, para, icone: Icone }) => (
                  <NavLink
                    key={para}
                    to={para}
                    onClick={aoFecharGaveta}
                    title={recolhida ? rotulo : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg border-l-2 py-2 pl-2.5 pr-3 text-sm font-medium no-underline transition-colors duration-150 hover:no-underline',
                        recolhida && 'md:mx-1 md:justify-center md:border-l-0 md:px-0 md:py-2.5',
                        isActive
                          ? 'border-action bg-action-tint text-action hover:text-action'
                          : 'border-transparent text-conteudo-muted hover:bg-surface-elevated hover:text-conteudo-heading',
                      )
                    }
                  >
                    <Icone size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
                    <span className={cn('truncate', recolhida && 'md:sr-only')}>{rotulo}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div
          className={cn(
            'shrink-0 space-y-0.5 border-t border-borda px-5 py-4 text-center text-xs text-conteudo-muted',
            recolhida && 'md:hidden',
          )}
        >
          <p className="font-medium">ControlHS {__VERSAO_APP__}</p>
          <p>© {new Date().getFullYear()} Health &amp; Safety Tech</p>
        </div>
      </aside>
    </>
  );
}
