// src/main.tsx

import React, { type ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { DashboardProvider } from './context/DashboardContext';
import { TransferenciasProvider } from './context/TransferenciasContext';
import { PatrimoniosProvider } from './context/PatrimoniosContext';
import { BaixasProvider } from './context/BaixasContext';
import { CadastrosProvider } from './context/CadastrosContext';
import { InventarioProvider } from './context/InventarioContext';
import { LogsProvider } from './context/LogsContext';
import { AnexosProvider } from './context/AnexosContext';
import './styles/index.css'; // Importa o Tailwind e estilos globais

// Contexts de dados. Cada um carrega só quando há token, e de novo quando ele
// muda (ver o useEffect de cada um). Não são recriados no login: recriar
// desmontaria a página /auth/callback no meio da troca do ticket.
// Transferências e Baixas leem os bens de Patrimônios, que fica por fora.
function ProvedoresDeDados({ children }: { children: ReactNode }) {
  return (
    <PatrimoniosProvider>
      <TransferenciasProvider>
        <BaixasProvider>
          <AnexosProvider>
            <CadastrosProvider>
              <InventarioProvider>
                <DashboardProvider>
                  <LogsProvider>{children}</LogsProvider>
                </DashboardProvider>
              </InventarioProvider>
            </CadastrosProvider>
          </AnexosProvider>
        </BaixasProvider>
      </TransferenciasProvider>
    </PatrimoniosProvider>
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
