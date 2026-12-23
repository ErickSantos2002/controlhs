import { useState } from 'react';
import toast from 'react-hot-toast';
import { usePatrimonios } from '../../context/PatrimoniosContext';
import { useCadastros } from '../../hooks/useCadastros';
import { useEmailDoUsuario } from '../../hooks/useEmailDoUsuario';
import { useGravacao } from '../../hooks/useGravacao';
import { nomeRepetido, perfilDo, TEXTOS } from '../../lib/cadastros';
import { mensagemDeErro } from '../../lib/erros';
import { ROLES, type Usuario } from '../../types/cadastros.types';
import { SeletorDaLista } from '../SeletorDaLista';
import { Alert, Button, Input, Modal, ModalFooter, SelectMenu } from '../ui';
import { CamposDeSenha, errosDeSenha, SEM_SENHA, type Senhas } from './CamposDeSenha';

interface UsuarioModalProps {
  pedido: 'criar' | Usuario;
  aoFechar: () => void;
}
type Campos = Senhas & { username: string; email: string };

const PERFIS = ROLES.map((r) => ({ value: r, label: r }));
const DICA_DO_EMAIL = {
  carregando: 'Carregando o e-mail…',
  falhou: 'Não foi possível carregar o e-mail. Salvar não muda o que está gravado.',
  pronto:
    'Com e-mail, a pessoa também entra pelo botão "Entrar com Microsoft". Sem e-mail, só com senha.',
};

/** Criar e editar usuário. Montar a cada abertura. */
export function UsuarioModal({ pedido, aoFechar }: UsuarioModalProps) {
  const { setores, usuarios, atualizar } = usePatrimonios();
  const { criarUsuario, editarUsuario } = useCadastros();
  const editado = pedido === 'criar' ? null : pedido;
  const lido = useEmailDoUsuario(editado?.id);

  const [username, setUsername] = useState(editado?.username ?? '');
  /** Nulo enquanto ninguém digitou: vale o que veio da API. */
  const [digitado, setDigitado] = useState<string | null>(null);
  const [senhas, setSenhas] = useState(SEM_SENHA);
  const [perfil, setPerfil] = useState<string>(editado ? perfilDo(editado) : 'Usuário');
  const [setor, setSetor] = useState<number | undefined>(editado?.setor_id ?? undefined);
  const { formRef, erros, recusa, gravando, enviar, limpar } = useGravacao<Campos>();
  const email = digitado ?? lido.email;

  const validar = (): Partial<Campos> => {
    const e: Partial<Campos> = {};
    if (username.trim().length < 3) e.username = 'Use pelo menos 3 letras';
    else if (nomeRepetido(username, usuarios, editado?.id)) e.username = TEXTOS.usuarios.repetido;
    const mudaSenha = !editado || senhas.senha || senhas.confirmacao;
    return mudaSenha ? { ...e, ...errosDeSenha(senhas) } : e;
  };
  const gravar = async () => {
    const comuns = { username, role_name: perfil };
    if (editado)
      await editarUsuario(editado.id, {
        ...comuns,
        setor_id: setor,
        // Campo vazio por falha de rede não pode apagar o e-mail de ninguém.
        ...(lido.estado === 'pronto' && { email: email.trim() || null }),
        ...(senhas.senha && { password: senhas.senha }),
      });
    else await criarUsuario({ ...comuns, password: senhas.senha, setor_id: setor, email });
    toast.success(editado ? TEXTOS.usuarios.atualizado : TEXTOS.usuarios.criado);
    aoFechar();
  };
  const falhou = (err: unknown): Partial<Campos> | string => {
    void atualizar();
    const resposta = (err as { response?: { status?: number; data?: { detail?: unknown } } })
      ?.response;
    if (resposta?.data?.detail === 'Username already registered')
      return { username: TEXTOS.usuarios.repetido };
    if (resposta?.data?.detail === 'E-mail já cadastrado em outro usuário')
      return { email: 'Este e-mail já está em outro usuário' };
    if (resposta?.status === 422) return { email: 'Confira o e-mail digitado' };
    return mensagemDeErro(err, 'Não foi possível salvar o usuário. Tente novamente.');
  };

  return (
    <Modal
      open
      size="lg"
      title={editado ? TEXTOS.usuarios.editar : TEXTOS.usuarios.novo}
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
          label="Nome de usuário *"
          className="max-sm:text-base"
          autoComplete="off"
          autoCapitalize="none"
          maxLength={50}
          value={username}
          error={erros.username}
          onChange={(e) => {
            setUsername(e.target.value);
            limpar('username');
          }}
        />
        <Input
          label="E-mail corporativo"
          type="email"
          className="max-sm:text-base"
          autoComplete="off"
          maxLength={255}
          disabled={lido.estado !== 'pronto'}
          hint={DICA_DO_EMAIL[lido.estado]}
          value={email}
          error={erros.email}
          onChange={(e) => {
            setDigitado(e.target.value);
            limpar('email');
          }}
        />
        <SelectMenu label="Perfil *" options={PERFIS} value={perfil} onChange={setPerfil} />
        <SeletorDaLista
          rotulo="Setor"
          vazio="Nenhum"
          itens={setores}
          valor={setor}
          aoMudar={setSetor}
        />
        <CamposDeSenha
          rotulo="Senha"
          dica={editado ? 'Deixe em branco para manter a atual' : undefined}
          obrigatoria={!editado}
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
            {editado ? 'Salvar' : TEXTOS.usuarios.criar}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
