import { Helmet } from 'react-helmet';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui';

export default function Bloqueio() {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 text-center">
      <Helmet>
        <title>Acesso negado | ControlHS</title>
      </Helmet>
      <h1 className="text-xl font-semibold text-conteudo-heading">Acesso negado</h1>
      <p className="max-w-xs text-conteudo-muted">
        Você não tem permissão para acessar esta página.
      </p>
      <Button variant="secondary" onClick={() => navigate('/dashboard')}>
        Ir para o início
      </Button>
    </div>
  );
}
