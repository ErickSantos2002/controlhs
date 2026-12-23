import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Carregando } from './components/Carregando';
import { AppLayout } from './components/layout/AppLayout';
import { TelaAntiga } from './components/layout/TelaAntiga';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './hooks/useAuth';

const Login = lazy(() => import('./pages/Login'));
const AuthCallback = lazy(() => import('./pages/AuthCallback'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Patrimonios = lazy(() => import('./pages/Patrimonios'));
const PatrimonioPagina = lazy(() => import('./pages/PatrimonioPagina'));
const Transferencias = lazy(() => import('./pages/Transferencias'));
const Baixas = lazy(() => import('./pages/Baixas'));
const Inventarios = lazy(() => import('./pages/Inventarios'));
const InventarioConferencia = lazy(() => import('./pages/InventarioConferencia'));
const CadastrosBasicos = lazy(() => import('./pages/CadastrosBasicos'));
const Logs = lazy(() => import('./pages/Logs'));
const Bloqueio = lazy(() => import('./pages/Bloqueio'));
const NotFound = lazy(() => import('./pages/NotFound'));

// Fora da moldura das telas antigas: "Acesso negado" já é do visual novo.
function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return user?.role === 'Administrador' ? <>{children}</> : <Bloqueio />;
}

/** Tela ainda não migrada. A `key` evita herdar a rolagem da tela anterior. */
const antiga = (chave: string, tela: ReactNode) => <TelaAntiga key={chave}>{tela}</TelaAntiga>;

export default function AppRoutes() {
  return (
    <Suspense fallback={<Carregando telaInteira />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        {/* Volta do login com Microsoft: troca o ticket e vai para o dashboard. */}
        <Route path="/auth/callback" element={<AuthCallback />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={antiga('dashboard', <Dashboard />)} />
          <Route path="/patrimonios" element={antiga('patrimonios', <Patrimonios />)} />
          <Route path="/patrimonios/:id" element={<PatrimonioPagina />} />
          <Route path="/transferencias" element={antiga('transferencias', <Transferencias />)} />
          <Route path="/baixas" element={antiga('baixas', <Baixas />)} />
          <Route path="/inventarios" element={antiga('inventarios', <Inventarios />)} />
          <Route path="/inventarios/:id/conferencia" element={<InventarioConferencia />} />
          <Route path="/cadastros" element={antiga('cadastros', <CadastrosBasicos />)} />
          <Route
            path="/logs"
            element={<RequireAdmin>{antiga('logs', <Logs />)}</RequireAdmin>}
          />
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
