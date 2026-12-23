import { useState } from 'react';
import toast from 'react-hot-toast';
import { usePatrimonios } from '../../context/PatrimoniosContext';
import { useCadastros } from '../../hooks/useCadastros';
import { useGravacao } from '../../hooks/useGravacao';
import { nomeRepetido, TEXTOS } from '../../lib/cadastros';
import { mensagemDeErro } from '../../lib/erros';
import type { Categoria, Setor } from '../../types/cadastros.types';
import { Alert, Button, Input, Modal, ModalFooter, Textarea } from '../ui';

interface CadastroModalProps {
  tipo: 'categorias' | 'setores';
  /** O cadastro, para editar; `criar`, para um novo. */
  pedido: 'criar' | Categoria | Setor;
  aoFechar: () => void;
}

/** Criar e editar categoria ou setor. Montar a cada abertura. */
export function CadastroModal({ tipo, pedido, aoFechar }: CadastroModalProps) {
  const dados = usePatrimonios();
  const { criarCategoria, criarSetor, editarCategoria, editarSetor } = useCadastros();
  const textos = TEXTOS[tipo];
  const editado = pedido === 'criar' ? null : pedido;
  const [nome, setNome] = useState(editado?.nome ?? '');
  const [descricao, setDescricao] = useState(editado?.descricao ?? '');
  const { formRef, erros, recusa, gravando, enviar, limpar } = useGravacao<{ nome: string }>();

  const validar = () => {
    // Nome curto que já existia pode ficar: há setor com sigla de duas letras.
    if (nome.trim().length < 3 && nome.trim() !== editado?.nome)
      return { nome: 'Dê um nome com pelo menos 3 letras' };
    return nomeRepetido(nome, dados[tipo], editado?.id) ? { nome: textos.repetido } : {};
  };
  const gravar = async () => {
    const novo = { nome: nome.trim(), descricao: descricao.trim() || null };
    if (editado) await (tipo === 'setores' ? editarSetor : editarCategoria)(editado.id, novo);
    else await (tipo === 'setores' ? criarSetor : criarCategoria)(novo);
    toast.success(editado ? textos.atualizado : textos.criado);
    aoFechar();
  };
  const falhou = (err: unknown) => {
    // Outra pessoa pode ter mudado ou excluído.
    void dados.atualizar();
    return mensagemDeErro(err, 'Não foi possível salvar. Tente novamente.');
  };

  return (
    <Modal
      open
      title={editado ? textos.editar : textos.novo}
      onClose={() => {
        if (!gravando) aoFechar();
      }}
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={enviar(validar, gravar, falhou)}
        className="space-y-4 text-sm text-conteudo"
      >
        {recusa && <Alert variant="danger">{recusa}</Alert>}
        <Input
          label="Nome *"
          className="max-sm:text-base"
          autoComplete="off"
          maxLength={100}
          value={nome}
          error={erros.nome}
          onChange={(e) => {
            setNome(e.target.value);
            limpar('nome');
          }}
        />
        <Textarea
          label="Descrição"
          className="max-sm:text-base"
          rows={4}
          maxLength={500}
          hint={`${descricao.length} de 500 letras`}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        <ModalFooter className="flex-wrap">
          <Button type="button" variant="secondary" disabled={gravando} onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" loading={gravando}>
            {editado ? 'Salvar' : textos.criar}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
