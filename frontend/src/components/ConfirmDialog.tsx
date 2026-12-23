import type { ReactNode } from 'react';
import { Button, Modal, ModalFooter } from './ui';

interface ConfirmDialogProps {
  aberto: boolean;
  titulo: string;
  children?: ReactNode;
  rotuloConfirmar: string;
  rotuloCancelar?: string;
  /** Ação que não tem volta: o botão de confirmar fica vermelho. */
  perigo?: boolean;
  /** Enquanto a ação roda, a janela não fecha nem confirma de novo. */
  ocupado?: boolean;
  aoConfirmar: () => void;
  aoFechar: () => void;
}

/** A pergunta "tem certeza?" do sistema, no lugar do `window.confirm`. */
export function ConfirmDialog({
  aberto,
  titulo,
  children,
  rotuloConfirmar,
  rotuloCancelar = 'Cancelar',
  perigo = false,
  ocupado = false,
  aoConfirmar,
  aoFechar,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={aberto}
      title={titulo}
      onClose={() => {
        if (!ocupado) aoFechar();
      }}
    >
      <div className="space-y-4 text-sm text-conteudo">{children}</div>
      <ModalFooter className="flex-wrap">
        <Button type="button" variant="secondary" disabled={ocupado} onClick={aoFechar}>
          {rotuloCancelar}
        </Button>
        <Button
          type="button"
          variant={perigo ? 'danger' : 'primary'}
          loading={ocupado}
          onClick={aoConfirmar}
        >
          {rotuloConfirmar}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
