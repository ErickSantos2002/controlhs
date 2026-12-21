// src/main.tsx

import React, { useContext, type ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthContext, AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { DashboardProvider } from './context/DashboardContext';
import { TransferenciasProvider } from './context/TransferenciasContext';
import { PatrimoniosProvider } from './context/PatrimoniosContext';
import { CadastrosProvider } from './context/CadastrosContext';
import { InventarioProvider } from './context/InventarioContext';
import { LogsProvider } from './context/LogsContext';
import { AnexosProvider } from './context/AnexosContext';
import './styles/index.css'; // Importa o Tailwind e estilos globais

// Os contexts de dados carregam tudo uma vez, ao montar. Como a API só responde
// com login, eles são recriados quando o token muda: no login carregam com o
// token novo, e no logout não sobra dado do usuário anterior.
function ProvedoresDeDados({ children }: { children: ReactNode }) {
  const { token } = useContext(AuthContext);
  return (
    <TransferenciasProvider key={token ?? 'sem-login'}>
      <PatrimoniosProvider>
        <AnexosProvider>
          <CadastrosProvider>
            <InventarioProvider>
              <DashboardProvider>
                <LogsProvider>{children}</LogsProvider>
              </DashboardProvider>
            </InventarioProvider>
          </CadastrosProvider>
        </AnexosProvider>
      </PatrimoniosProvider>
    </TransferenciasProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <ProvedoresDeDados>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </ProvedoresDeDados>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
