import { useMemo, useRef, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { useBaixas } from '../context/BaixasContext';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { mensagemDeErro } from '../lib/erros';
import { bensParaEscolher } from '../lib/patrimonios';
import { calcularStatusBaixa, TIPO_BAIXA_LABELS } from '../types/baixas.types';
import { SeletorDaLista } from './SeletorDaLista';
import { Alert, Button, Modal, ModalFooter, SelectMenu, Textarea } from './ui';

interface JanelaProps {
  aoFechar: () => void;
}
type Erros = { bem?: string; motivo?: string };

const TIPOS = Object.entries(TIPO_BAIXA_LABELS).map(([value, label]) => ({ value, label }));

export default function BaixaModal({ aberto, ...props }: JanelaProps & { aberto: boolean }) {
  // Montar a cada abertura já começa com o formulário limpo.
  return aberto ? <Janela {...props} /> : null;
}

function Janela({ aoFechar }: JanelaProps) {
  const { patrimonios } = usePatrimonios();
  const { baixas, createBaixa } = useBaixas();
  const [bem, setBem] = useState<number>();
  const [tipo, setTipo] = useState('descarte');
  const [motivo, setMotivo] = useState('');
  const [erros, setErros] = useState<Erros>({});
  const [recusa, setRecusa] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  /** Vale já no segundo clique, antes de o botão ser desenhado desabilitado. */
  const emCurso = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const bens = useMemo(() => bensParaEscolher(patrimonios), [patrimonios]);

  function validar(): Erros {
    const e: Erros = {};
    if (!bem) e.bem = 'Selecione um patrimônio';
    // A API não confere isso, e deixaria pedir duas.
    else if (baixas.some((b) => b.patrimonio_id === bem && calcularStatusBaixa(b) === 'pendente'))
      e.bem = 'Este patrimônio já possui uma baixa pendente';
    if (!motivo.trim()) e.motivo = 'O motivo é obrigatório';
    return e;
  }

  async function solicitar(evento: FormEvent) {
    evento.preventDefault();
    if (emCurso.current) return;
    const novos = validar();
    setErros(novos);
    setRecusa(null);
    if (!bem || Object.keys(novos).length > 0) {
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    emCurso.current = true;
    setGravando(true);
    try {
      await createBaixa({ patrimonio_id: bem, tipo, motivo: motivo.trim() });
      toast.success('Baixa solicitada. Agora ela espera a aprovação.');
      aoFechar();
    } catch (err) {
      setRecusa(mensagemDeErro(err, 'Não foi possível solicitar a baixa.'));
    } finally {
      emCurso.current = false;
      setGravando(false);
    }
  }

  return (
    <Modal
      open
      size="lg"
      title="Nova baixa"
      onClose={() => {
        if (!gravando) aoFechar();
      }}
    >
      <form ref={formRef} noValidate onSubmit={solicitar} className="space-y-4 text-sm text-conteudo">
        {recusa && <Alert variant="danger">{recusa}</Alert>}
        <SeletorDaLista
          rotulo="Patrimônio *"
          itens={bens}
          valor={bem}
          erro={erros.bem}
          aoMudar={(id) => {
            setBem(id);
            setErros((e) => ({ ...e, bem: undefined }));
          }}
        />
        <SelectMenu label="Tipo de baixa *" options={TIPOS} value={tipo} onChange={setTipo} />
        <Textarea
          label="Motivo *"
          className="max-sm:text-base"
          rows={3}
          value={motivo}
          error={erros.motivo}
          onChange={(e) => {
            setMotivo(e.target.value);
            setErros((x) => ({ ...x, motivo: undefined }));
          }}
        />
        <p className="text-conteudo-muted">
          O bem só passa a constar como baixado depois que um administrador aprovar.
        </p>

        <ModalFooter className="flex-wrap">
          <Button type="button" variant="secondary" disabled={gravando} onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" loading={gravando}>
            Solicitar baixa
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
