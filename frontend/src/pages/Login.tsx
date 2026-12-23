import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { MolduraDeEntrada } from '../components/layout/MolduraDeEntrada';
import { LogoMicrosoft } from '../components/LogoMicrosoft';
import { Alert, Button, Input } from '../components/ui';
import { ssoAtivo } from '../services/controlapi';
import { irParaLoginMicrosoft, mensagemDeErroSso } from '../lib/sso';

const Login: React.FC = () => {
  const { login, loading, error, user } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [verSenha, setVerSenha] = useState(false);
  const [mostrarMicrosoft, setMostrarMicrosoft] = useState(false);
  // Volta da Microsoft com erro: /login?erro_sso=<código>. Lido uma vez e
  // tirado da barra, para não reaparecer ao recarregar.
  const [erroSso, setErroSso] = useState<string | null>(() =>
    mensagemDeErroSso(new URLSearchParams(window.location.search).get('erro_sso')),
  );

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('erro_sso')) {
      window.history.replaceState(window.history.state, '', '/login');
    }
    let vivo = true;
    void ssoAtivo().then((ativo) => {
      if (vivo) setMostrarMicrosoft(ativo);
    });
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      if (location.pathname !== '/dashboard') {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [user, navigate, location.pathname]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroSso(null);
    await login(username, password);
  };

  const erro = erroSso || error;

  return (
    <MolduraDeEntrada
      titulo="Bem-vindo de volta"
      subtitulo="Entre com suas credenciais para continuar"
    >
      {erro && <Alert variant="danger">{erro}</Alert>}

      <form onSubmit={handleSubmit} className="space-y-5">
        <Input
          label="Usuário"
          type="text"
          value={username}
          autoComplete="username"
          onChange={(e) => setUsername(e.target.value)}
          disabled={loading}
          autoFocus
          required
        />
        <div className="relative">
          <Input
            label="Senha"
            type={verSenha ? 'text' : 'password'}
            value={password}
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            className="pr-10"
            required
          />
          {/* O campo é o último elemento do Input: `bottom-0` cai sobre ele. */}
          <button
            type="button"
            onClick={() => setVerSenha((v) => !v)}
            aria-label={verSenha ? 'Ocultar senha' : 'Mostrar senha'}
            className="absolute bottom-0 right-0 flex h-[38px] w-10 items-center justify-center rounded-r-lg text-conteudo-muted transition-colors hover:text-conteudo"
          >
            {verSenha ? (
              <EyeOff size={18} aria-hidden="true" />
            ) : (
              <Eye size={18} aria-hidden="true" />
            )}
          </button>
        </div>
        <Button type="submit" size="lg" fullWidth loading={loading}>
          Entrar
        </Button>
      </form>

      {mostrarMicrosoft && (
        <div className="space-y-5">
          <div className="flex items-center gap-3 text-xs text-conteudo-muted">
            <div className="h-px flex-1 bg-borda" />
            ou
            <div className="h-px flex-1 bg-borda" />
          </div>
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            icon={<LogoMicrosoft />}
            onClick={irParaLoginMicrosoft}
            disabled={loading}
          >
            Entrar com Microsoft
          </Button>
        </div>
      )}

      <p className="text-center text-xs text-conteudo-muted">
        Problemas para acessar? Contate o administrador.
      </p>
    </MolduraDeEntrada>
  );
};

export default Login;
