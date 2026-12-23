import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { consumirNonceSso, TICKET_INVALIDO } from '../lib/sso';
import { MolduraDeEntrada } from '../components/layout/MolduraDeEntrada';
import { Alert, Button, Spinner } from '../components/ui';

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
        navigate('/dashboard', { replace: true });
      } else {
        setFalhou(true);
      }
    })();
  }, [entrarComTicket, navigate]);

  return (
    <MolduraDeEntrada titulo={falhou ? 'Não foi possível entrar' : 'Entrando…'}>
      {falhou ? (
        <div className="space-y-5">
          <Alert variant="danger">{error || TICKET_INVALIDO}</Alert>
          <Button
            variant="secondary"
            fullWidth
            onClick={() => navigate('/login', { replace: true })}
          >
            Voltar para o login
          </Button>
        </div>
      ) : (
        <div role="status" className="flex items-center gap-3 text-sm text-conteudo-muted">
          <Spinner aria-hidden="true" />
          Confirmando o acesso com a Microsoft
        </div>
      )}
    </MolduraDeEntrada>
  );
};

export default AuthCallback;
