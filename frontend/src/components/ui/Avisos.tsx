import { Toaster } from 'react-hot-toast';

/** Os avisos de canto de tela (`toast`). Um só no sistema, em `App.tsx`. */
export function Avisos() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        style: {
          background: 'var(--toast-bg)',
          color: 'var(--toast-color)',
          border: '1px solid var(--toast-border)',
        },
        success: {
          iconTheme: { primary: 'var(--fill-success)', secondary: 'var(--toast-bg)' },
        },
        error: {
          iconTheme: { primary: 'var(--fill-danger)', secondary: 'var(--toast-bg)' },
        },
      }}
    />
  );
}
