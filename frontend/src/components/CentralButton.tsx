import logo from '../assets/HS2.ico';
import { Tooltip } from './ui';

/** Atalho flutuante para a Central HS. Abaixo das janelas e da gaveta (z-30). */
export default function CentralButton() {
  return (
    <Tooltip label="Central HS" position="left" className="!fixed bottom-6 right-6 z-30">
      <a
        href="https://centralhs.healthsafetytech.com"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Abrir a Central HS (nova aba)"
        className="flex h-12 w-12 items-center justify-center rounded-full border border-borda bg-surface shadow-lg transition-colors hover:border-action"
      >
        <img src={logo} alt="" className="h-7 w-7 object-contain" />
      </a>
    </Tooltip>
  );
}
