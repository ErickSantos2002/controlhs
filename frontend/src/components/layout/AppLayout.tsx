import { Suspense, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Carregando } from '../Carregando';
import CentralButton from '../CentralButton';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

/** A casca das páginas logadas: menu, topo e a área que rola. */
export function AppLayout() {
  const [menuRecolhido, setMenuRecolhido] = useState(false);
  const [gavetaAberta, setGavetaAberta] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-surface-base">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:rounded-lg focus:bg-action focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-primary"
      >
        Pular para o conteúdo principal
      </a>

      <Sidebar
        recolhida={menuRecolhido}
        gavetaAberta={gavetaAberta}
        aoFecharGaveta={() => setGavetaAberta(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar
          menuRecolhido={menuRecolhido}
          gavetaAberta={gavetaAberta}
          aoAbrirGaveta={() => setGavetaAberta(true)}
          aoAlternarMenu={() => setMenuRecolhido((v) => !v)}
        />
        {/* `relative`: segura o que é absoluto aqui dentro (`sr-only` inclusive),
            que sem isso esticaria a rolagem do documento. */}
        <main id="conteudo" tabIndex={-1} className="relative flex-1 overflow-y-auto p-4 outline-none md:p-6">
          <Suspense fallback={<Carregando />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      <CentralButton />
    </div>
  );
}
