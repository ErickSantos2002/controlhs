import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useBaixas } from '../../context/BaixasContext';
import { usePatrimonios } from '../../context/PatrimoniosContext';
import { useTransferencias } from '../../context/TransferenciasContext';
import { codigoDoBem } from '../../lib/conferencia';
import { mensagemDeErro } from '../../lib/erros';
import type { Patrimonio } from '../../types/patrimonios.types';
import { ConfirmDialog } from '../ConfirmDialog';
import { Alert } from '../ui';

interface ExcluirPatrimonioProps {
  /** Nulo deixa a janela fechada. */
  bem: Patrimonio | null;
  aoFechar: () => void;
  aoExcluir: () => void;
}

export function ExcluirPatrimonio({ bem, aoFechar, aoExcluir }: ExcluirPatrimonioProps) {
  const { deletePatrimonio } = usePatrimonios();
  const { transferencias, refreshData: recarregarTransferencias } = useTransferencias();
  const { refreshData: recarregarBaixas } = useBaixas();
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => setErro(null), [bem?.id]);

  if (!bem) return null;
  const quantas = transferencias.filter((t) => t.patrimonio_id === bem.id).length;

  async function excluir(alvo: Patrimonio) {
    setExcluindo(true);
    setErro(null);
    try {
      await deletePatrimonio(alvo.id);
    } catch (err) {
      setErro(mensagemDeErro(err, 'Não foi possível excluir o bem.'));
      return;
    } finally {
      setExcluindo(false);
    }
    toast.success('Patrimônio excluído.');
    // A API apaga as baixas do bem junto.
    void recarregarTransferencias();
    void recarregarBaixas();
    aoExcluir();
  }

  return (
    <ConfirmDialog
      aberto
      titulo="Excluir patrimônio"
      rotuloConfirmar="Excluir patrimônio"
      perigo
      ocupado={excluindo}
      aoConfirmar={() => void excluir(bem)}
      aoFechar={aoFechar}
    >
      {erro && <Alert variant="danger">{erro}</Alert>}
      <p className="break-words">
        Excluir "{bem.nome}" (#{codigoDoBem(bem.id)})? Os anexos, as baixas e os itens de inventário
        deste bem são apagados junto. Não dá para desfazer.
      </p>
      {quantas > 0 && (
        <Alert variant="warning">
          Este bem tem {quantas} {quantas === 1 ? 'transferência registrada' : 'transferências registradas'},
          e o sistema não permite excluir bens com transferência. Para tirá-lo de uso, registre uma
          baixa.
        </Alert>
      )}
    </ConfirmDialog>
  );
}
