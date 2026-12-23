import { useRef, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { useInventario } from '../context/InventarioContext';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { useAuth } from '../hooks/useAuth';
import { mensagemDeErro } from '../lib/erros';
import { bensDoEscopo, TIPOS_DE_INVENTARIO } from '../lib/inventarios';
import { plural } from '../lib/utils';
import type { Inventario, TipoInventario } from '../types/inventarios.types';
import { SeletorDaLista } from './SeletorDaLista';
import { Alert, Button, Input, Modal, ModalFooter, SelectMenu, Textarea } from './ui';

interface JanelaProps {
  /** Um inventário, para editar; `criar`, para um novo. */
  pedido: 'criar' | Inventario;
  aoFechar: () => void;
}
type Erros = { titulo?: string; setor?: string; categoria?: string };

const TIPOS = Object.entries(TIPOS_DE_INVENTARIO).map(([value, label]) => ({ value, label }));

export default function InventarioModal({
  pedido,
  aoFechar,
}: Omit<JanelaProps, 'pedido'> & { pedido: JanelaProps['pedido'] | null }) {
  // Montar a cada abertura já começa com o formulário certo.
  return pedido && <Janela pedido={pedido} aoFechar={aoFechar} />;
}

function Janela({ pedido, aoFechar }: JanelaProps) {
  const { user } = useAuth();
  const { patrimonios, setores, categorias, usuarios, loading, error } = usePatrimonios();
  const { createInventario, updateInventario, atualizar } = useInventario();
  const editado = pedido === 'criar' ? null : pedido;

  const [titulo, setTitulo] = useState(editado?.titulo ?? '');
  const [descricao, setDescricao] = useState(editado?.descricao ?? '');
  const [tipo, setTipo] = useState<TipoInventario>('geral');
  const [setor, setSetor] = useState<number>();
  const [categoria, setCategoria] = useState<number>();
  // Sem ninguém escolhido, a API grava quem criou: melhor já mostrar.
  const [responsavel, setResponsavel] = useState<number | undefined>(
    (editado ? editado.responsavel_id : user?.id) ?? undefined,
  );
  const [erros, setErros] = useState<Erros>({});
  const [recusa, setRecusa] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  /** Vale já no segundo clique, antes de o botão ser desenhado desabilitado. */
  const emCurso = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  function validar(): Erros {
    const e: Erros = {};
    if (titulo.trim().length < 3) e.titulo = 'Dê um título com pelo menos 3 letras';
    if (!editado && tipo === 'por_setor' && !setor) e.setor = 'Selecione um setor';
    if (!editado && tipo === 'por_categoria' && !categoria) e.categoria = 'Selecione uma categoria';
    return e;
  }

  async function gravar(evento: FormEvent) {
    evento.preventDefault();
    if (emCurso.current) return;
    const novos = validar();
    setErros(novos);
    setRecusa(null);
    if (Object.keys(novos).length > 0) {
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    emCurso.current = true;
    setGravando(true);
    const comuns = {
      titulo: titulo.trim(),
      descricao: descricao.trim() || null,
      responsavel_id: responsavel ?? null,
    };
    try {
      if (editado) await updateInventario(editado.id, comuns);
      else
        await createInventario({
          ...comuns,
          tipo,
          filtro_setor_id: tipo === 'por_setor' ? setor : null,
          filtro_categoria_id: tipo === 'por_categoria' ? categoria : null,
        });
      toast.success(editado ? 'Inventário atualizado.' : 'Inventário criado.');
      aoFechar();
    } catch (err) {
      setRecusa(mensagemDeErro(err, 'Não foi possível salvar o inventário.'));
      // Pode ter sido encerrado ou excluído por outra pessoa.
      if (editado) void atualizar();
    } finally {
      emCurso.current = false;
      setGravando(false);
    }
  }

  return (
    <Modal
      open
      size="lg"
      title={editado ? 'Editar inventário' : 'Novo inventário'}
      onClose={() => {
        if (!gravando) aoFechar();
      }}
    >
      <form ref={formRef} noValidate onSubmit={gravar} className="space-y-4 text-sm text-conteudo">
        {recusa && <Alert variant="danger">{recusa}</Alert>}
        <Input
          label="Título *"
          className="max-sm:text-base"
          maxLength={200}
          value={titulo}
          error={erros.titulo}
          onChange={(e) => {
            setTitulo(e.target.value);
            setErros((x) => ({ ...x, titulo: undefined }));
          }}
        />
        <Textarea
          label="Descrição"
          className="max-sm:text-base"
          rows={3}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        {!editado && (
          <>
            <SelectMenu
              label="Tipo *"
              options={TIPOS}
              value={tipo}
              onChange={(v) => setTipo(v as TipoInventario)}
            />
            {tipo === 'por_setor' && (
              <SeletorDaLista
                rotulo="Setor *"
                itens={setores}
                valor={setor}
                erro={erros.setor}
                aoMudar={(id) => {
                  setSetor(id);
                  setErros((x) => ({ ...x, setor: undefined }));
                }}
              />
            )}
            {tipo === 'por_categoria' && (
              <SeletorDaLista
                rotulo="Categoria *"
                itens={categorias}
                valor={categoria}
                erro={erros.categoria}
                aoMudar={(id) => {
                  setCategoria(id);
                  setErros((x) => ({ ...x, categoria: undefined }));
                }}
              />
            )}
          </>
        )}
        <SeletorDaLista
          rotulo="Responsável"
          vazio={editado ? 'Nenhum' : 'Quem está criando'}
          itens={usuarios.map((u) => ({ id: u.id, nome: u.username }))}
          valor={responsavel}
          aoMudar={setResponsavel}
        />
        {editado ? (
          <p className="text-conteudo-muted">
            Para encerrar, use Conferir: lá ficam Finalizar e Cancelar, que registram a data de fim.
          </p>
        ) : (
          // Sem os bens carregados, a conta diria "nenhum" à toa.
          !loading &&
          !error &&
          (tipo === 'geral' || (tipo === 'por_setor' ? setor : categoria)) && (
            <QuantosEntram
              {...bensDoEscopo(patrimonios, tipo, tipo === 'por_setor' ? setor : categoria)}
            />
          )
        )}

        <ModalFooter className="flex-wrap">
          <Button type="button" variant="secondary" disabled={gravando} onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" loading={gravando}>
            {editado ? 'Salvar' : 'Criar inventário'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

/** A lista de itens é montada na criação: bem cadastrado depois não entra. */
function QuantosEntram({ total, baixados }: { total: number; baixados: number }) {
  if (total === 0)
    return (
      <Alert variant="warning">Nenhum bem entra neste inventário: ele será criado vazio.</Alert>
    );
  return (
    <p className="text-conteudo-muted">
      {total} {plural(total, 'bem entra', 'bens entram')} neste inventário
      {baixados > 0 && `, ${baixados} já ${plural(baixados, 'baixado', 'baixados')}`}.
    </p>
  );
}
