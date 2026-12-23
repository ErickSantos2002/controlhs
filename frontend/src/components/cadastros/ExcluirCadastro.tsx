import { useState } from 'react';
import toast from 'react-hot-toast';
import { useInventario } from '../../context/InventarioContext';
import { usePatrimonios } from '../../context/PatrimoniosContext';
import { useTransferencias } from '../../context/TransferenciasContext';
import { useCadastros } from '../../hooks/useCadastros';
import { TEXTOS, usoDaCategoria, usoDoSetor } from '../../lib/cadastros';
import { mensagemDeErro } from '../../lib/erros';
import type { Categoria, Setor } from '../../types/cadastros.types';
import { ConfirmDialog } from '../ConfirmDialog';
import { Alert, Button, Modal, ModalFooter } from '../ui';

interface ExcluirCadastroProps {
  tipo: 'categorias' | 'setores';
  dado: Categoria | Setor;
  aoFechar: () => void;
}

/** Em uso não se exclui: o banco apagaria o vínculo de tudo o que o usa. */
export function ExcluirCadastro({ tipo, dado, aoFechar }: ExcluirCadastroProps) {
  const { patrimonios, usuarios } = usePatrimonios();
  const { transferencias, atualizar } = useTransferencias();
  const { inventarios, atualizar: atualizarInventarios } = useInventario();
  const { excluirCategoria, excluirSetor } = useCadastros();
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const textos = TEXTOS[tipo];
  const uso =
    tipo === 'setores'
      ? usoDoSetor(dado.id, { patrimonios, usuarios, transferencias, inventarios })
      : usoDaCategoria(dado.id, patrimonios, inventarios);

  if (uso)
    return (
      <Modal open title={textos.excluir} onClose={aoFechar}>
        <div className="space-y-4 text-sm text-conteudo">
          <p className="break-words">Não dá para excluir "{dado.nome}": está em uso.</p>
          <Alert variant="warning">{uso}</Alert>
        </div>
        <ModalFooter>
          <Button variant="secondary" onClick={aoFechar}>
            Fechar
          </Button>
        </ModalFooter>
      </Modal>
    );

  async function excluir() {
    setExcluindo(true);
    setErro(null);
    try {
      await (tipo === 'setores' ? excluirSetor : excluirCategoria)(dado.id);
      toast.success(textos.excluido);
      aoFechar();
    } catch (err) {
      setErro(mensagemDeErro(err, 'Não foi possível excluir. Tente novamente.'));
      // Alguém pode ter passado a usar, ou excluído antes.
      void atualizar();
      void atualizarInventarios();
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <ConfirmDialog
      aberto
      titulo={textos.excluir}
      rotuloConfirmar={textos.excluir}
      perigo
      ocupado={excluindo}
      aoConfirmar={() => void excluir()}
      aoFechar={aoFechar}
    >
      {erro && <Alert variant="danger">{erro}</Alert>}
      <p className="break-words">Excluir "{dado.nome}"? Não dá para desfazer.</p>
    </ConfirmDialog>
  );
}
