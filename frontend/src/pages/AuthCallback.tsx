import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../context/ThemeContext';
import { consumirNonceSso, TICKET_INVALIDO } from '../lib/sso';
import logo from '../assets/logo.png';

/**
 * Volta do login com Microsoft: `/auth/callback?ticket=<opaco>`. Copiado do
 * ChamadosHS (card #2985).
 *
 * O ticket é de uso único e vale 60 s. Ele sai da barra de endereço na hora
 * (não fica no histórico) e é trocado UMA vez: o StrictMode monta o componente
 * duas vezes em dev, e a segunda troca queimaria o ticket e mostraria erro a
 * quem acabou de entrar. Daí o `useRef`.
 *
 * O ticket é lido de `window.location`, e não do router, pelo mesmo motivo:
 * a leitura tem de acontecer antes de a barra ser limpa, uma vez só.
 */
const AuthCallback: React.FC = () => {
  const navigate = useNavigate();
  const { entrarComTicket, error } = useAuth();
  const { setDarkModeOnLogin } = useTheme();
  const [falhou, setFalhou] = useState(false);
  const iniciado = useRef(false);

  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;

    const ticket = new URLSearchParams(window.location.search).get('ticket');
    window.history.replaceState(window.history.state, '', '/auth/callback');

    void (async () => {
      // Sem o nonce, não foi este navegador que clicou no botão: é link de
      // outra pessoa (login CSRF), e entraria na conta dela. O nonce é
      // queimado antes da troca, aconteça o que acontecer.
      const desteNavegador = consumirNonceSso();
      if (!ticket || !desteNavegador) {
        setFalhou(true);
        return;
      }
      if (await entrarComTicket(ticket)) {
        setDarkModeOnLogin();
        navigate('/dashboard', { replace: true });
      } else {
        setFalhou(true);
      }
    })();
  }, [entrarComTicket, navigate, setDarkModeOnLogin]);

  return (
    <div className="fixed inset-0 flex items-center justify-center dark bg-darkGray px-6">
      <div className="w-full max-w-[360px] space-y-5 text-center">
        <img src={logo} alt="Health &amp; Safety" className="mx-auto max-h-[60px] object-contain" />
        {falhou ? (
          <>
            <div
              role="alert"
              className="text-sm text-red-400 text-center bg-red-900/40 p-2 rounded-lg border border-red-500/40"
            >
              {error || TICKET_INVALIDO}
            </div>
            <Link to="/login" replace className="text-sm font-medium text-blue-400 hover:underline">
              Voltar para o login
            </Link>
          </>
        ) : (
          <div className="flex items-center justify-center gap-3 text-gray-200">
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            <span>Entrando…</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuthCallback;
