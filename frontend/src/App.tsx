import { Helmet } from 'react-helmet';
import AppRoutes from './router';
import { Avisos } from './components/ui';

export default function App() {
  return (
    <>
      {/* Título das telas que não definem o seu. */}
      <Helmet defaultTitle="ControlHS" />
      <AppRoutes />
      <Avisos />
    </>
  );
}
