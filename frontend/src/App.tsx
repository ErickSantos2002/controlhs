import React from 'react';
import { useLocation } from 'react-router-dom';
import './styles/index.css'; // Importa o Tailwind e estilos globais
import AppRoutes from './router';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import CentralButton from './components/CentralButton';
import { Avisos } from './components/ui';

// Rotas onde o layout (Header/Sidebar) não deve aparecer (ex: login)
const noLayoutRoutes = ['/login', '/auth/callback'];

const App: React.FC = () => {
  const location = useLocation();
  const hideLayout = noLayoutRoutes.includes(location.pathname);

  if (hideLayout) {
    // 🔥 Quando for rota sem layout, renderiza só as rotas
    return (
      <>
        <AppRoutes />
        <Avisos />
      </>
    );
  }

  return (
    <>
      <div className="h-screen flex flex-col bg-gray-100 dark:bg-darkGray text-gray-900 dark:text-lightGray transition-colors">
        <Header />
        <div className="flex flex-1 overflow-hidden">
          <Sidebar />
          <main className="flex-1 overflow-auto bg-gray-100 dark:bg-darkGray transition-colors">
            <AppRoutes />
          </main>
        </div>
      </div>

      {/* Botão Flutuante Central HS */}
      <CentralButton />

      <Avisos />
    </>
  );
};

export default App;
