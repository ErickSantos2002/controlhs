import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface-base px-4 text-center">
      <p className="text-6xl font-bold text-conteudo-muted">404</p>
      <h1 className="text-xl font-semibold text-conteudo-heading">Página não encontrada</h1>
      <p className="max-w-xs text-conteudo-muted">
        O endereço que você acessou não existe ou foi removido.
      </p>
      <Button variant="secondary" onClick={() => navigate('/dashboard')}>
        Ir para o início
      </Button>
    </div>
  );
}
