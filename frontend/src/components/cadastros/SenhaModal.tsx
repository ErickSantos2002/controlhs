import { useState } from 'react';
import toast from 'react-hot-toast';
import { useCadastros } from '../../hooks/useCadastros';
import { useGravacao } from '../../hooks/useGravacao';
import { mensagemDeErro } from '../../lib/erros';
import type { Usuario } from '../../types/cadastros.types';
import { Alert, Button, Modal, ModalFooter } from '../ui';
import { CamposDeSenha, errosDeSenha, SEM_SENHA, type Senhas } from './CamposDeSenha';

/** Montar a cada abertura: o que foi digitado some ao fechar. */
export function SenhaModal({ usuario, aoFechar }: { usuario: Usuario; aoFechar: () => void }) {
  const { redefinirSenha } = useCadastros();
  const [senhas, setSenhas] = useState(SEM_SENHA);
  const { formRef, erros, recusa, gravando, enviar, limpar } = useGravacao<Senhas>();

  const gravar = async () => {
    await redefinirSenha(usuario.id, senhas.senha);
    toast.success(`Senha de ${usuario.username} redefinida.`);
    aoFechar();
  };

  return (
    <Modal
      open
      title={`Redefinir senha de ${usuario.username}`}
      onClose={() => {
        if (!gravando) aoFechar();
      }}
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={enviar(
          () => errosDeSenha(senhas),
          gravar,
          (err) => mensagemDeErro(err, 'Não foi possível redefinir a senha. Tente novamente.'),
        )}
        className="space-y-4 text-sm text-conteudo"
      >
        {recusa && <Alert variant="danger">{recusa}</Alert>}
        <CamposDeSenha
          rotulo="Nova senha"
          valor={senhas}
          erros={erros}
          aoMudar={(novas, campo) => {
            setSenhas(novas);
            limpar(campo);
          }}
        />
        <ModalFooter className="flex-wrap">
          <Button type="button" variant="secondary" disabled={gravando} onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" loading={gravando}>
            Redefinir senha
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
