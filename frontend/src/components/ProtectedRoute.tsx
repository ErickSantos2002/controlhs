import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Carregando } from './Carregando';

/** Só com sessão. Sem ela, vai para o login. */
export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) return <Carregando telaInteira />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
