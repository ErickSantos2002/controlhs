import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { cn } from '../../lib/utils';
import { Avatar, Switch } from '../ui';

interface TopbarProps {
  menuRecolhido: boolean;
  gavetaAberta: boolean;
  aoAbrirGaveta: () => void;
  aoAlternarMenu: () => void;
}

const BOTAO_DO_MENU =
  'rounded-lg p-2 text-conteudo-muted transition-colors hover:bg-surface-elevated hover:text-conteudo-heading';

export function Topbar({
  menuRecolhido,
  gavetaAberta,
  aoAbrirGaveta,
  aoAlternarMenu,
}: TopbarProps) {
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();
  const [aberto, setAberto] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);

  const fechar = useCallback(() => {
    setAberto(false);
    botaoRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar();
    };
    const aoClicarFora = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('mousedown', aoClicarFora);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('mousedown', aoClicarFora);
    };
  }, [aberto, fechar]);

  const sair = () => {
    logout();
    navigate('/login');
  };

  const nome = user?.username ?? '';

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-borda bg-surface px-4 md:px-6">
      <button
        type="button"
        className={cn(BOTAO_DO_MENU, 'hidden md:block')}
        onClick={aoAlternarMenu}
        aria-label={menuRecolhido ? 'Expandir menu' : 'Recolher menu'}
        aria-expanded={!menuRecolhido}
        aria-controls="menu-lateral"
      >
        <Menu size={20} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={cn(BOTAO_DO_MENU, 'md:hidden')}
        onClick={aoAbrirGaveta}
        aria-label="Abrir menu de navegação"
        aria-expanded={gavetaAberta}
        aria-controls="menu-lateral"
      >
        <Menu size={20} aria-hidden="true" />
      </button>

      <div ref={menuRef} className="relative min-w-0">
        <button
          ref={botaoRef}
          type="button"
          className={cn(
            'flex max-w-full items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-elevated',
            aberto && 'bg-surface-elevated',
          )}
          onClick={() => setAberto((v) => !v)}
          aria-label={`Menu do usuário: ${nome}`}
          aria-expanded={aberto}
          aria-haspopup="menu"
        >
          <Avatar name={nome || '?'} size="sm" className="shrink-0" />
          <div className="hidden min-w-0 max-w-[14rem] text-left md:block">
            <p className="truncate text-sm font-medium leading-tight text-conteudo">{nome}</p>
            <p className="truncate text-xs leading-tight text-conteudo-muted">{user?.role}</p>
          </div>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className="hidden shrink-0 text-conteudo-muted md:block"
          />
        </button>

        {aberto && (
          <div className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-56 rounded-xl border border-borda bg-surface py-1 shadow-xl">
            <div className="border-b border-borda px-3 py-2.5">
              <p className="truncate text-sm font-semibold text-conteudo-heading">{nome}</p>
              <p className="truncate text-xs text-conteudo-muted">{user?.role}</p>
            </div>

            <Switch
              checked={darkMode}
              onChange={toggleDarkMode}
              size="sm"
              className="w-full flex-row-reverse justify-between px-3 py-2 text-conteudo-muted transition-colors hover:bg-surface-elevated hover:text-conteudo"
              label={
                <span className="flex flex-1 items-center gap-2.5">
                  <Moon size={16} aria-hidden="true" />
                  <span className="flex-1 text-left">Modo escuro</span>
                </span>
              }
            />

            <div className="mt-1 border-t border-borda pt-1">
              <button
                type="button"
                className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-on-tint-danger transition-colors hover:bg-surface-elevated"
                onClick={sair}
              >
                <LogOut size={16} aria-hidden="true" />
                Sair
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
