import { useMemo, useRef, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { useTransferencias } from '../context/TransferenciasContext';
import { useAuth } from '../hooks/useAuth';
import { useNomes } from '../hooks/useNomes';
import { mensagemDeErro } from '../lib/erros';
import { bensParaEscolher } from '../lib/patrimonios';
import { deParaTexto } from '../lib/transferencias';
import { Carregando } from './Carregando';
import { Ficha } from './Ficha';
import { SeletorDaLista } from './SeletorDaLista';
import { Alert, Button, Modal, ModalFooter, Textarea } from './ui';

interface JanelaProps {
  aoFechar: () => void;
}

interface Formulario {
  bem?: number;
  setor?: number;
  responsavel?: number;
  motivo: string;
}
type Erros = Partial<Record<keyof Formulario, string>>;

/** O mínimo que a tela sempre exigiu. */
const MINIMO = 10;
const TITULOS = ['Escolha o patrimônio', 'Destino e motivo', 'Confira e solicite'];

export default function TransferenciaModal({ aberto, ...props }: JanelaProps & { aberto: boolean }) {
  // Montar a cada abertura já começa do primeiro passo.
  return aberto ? <Janela {...props} /> : null;
}

function Janela({ aoFechar }: JanelaProps) {
  const { patrimonios, setores, usuarios, loading } = usePatrimonios();
  const { createTransferencia, verificarTransferenciaPendente } = useTransferencias();
  const { user } = useAuth();
  const nomes = useNomes();
  const [passo, setPasso] = useState(1);
  const [form, setForm] = useState<Formulario>({ motivo: '' });
  const [erros, setErros] = useState<Erros>({});
  const [recusa, setRecusa] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  /** Vale já no segundo clique, antes de o botão ser desenhado desabilitado. */
  const emCurso = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  // A mesma regra da API: os demais só transferem o que está no nome deles.
  const qualquerBem = ['Administrador', 'Gestor'].includes(user?.role ?? '');
  const bens = useMemo(
    () =>
      bensParaEscolher(
        qualquerBem ? patrimonios : patrimonios.filter((p) => p.responsavel_id === user?.id),
      ),
    [patrimonios, qualquerBem, user?.id],
  );
  const pessoas = useMemo(() => usuarios.map((u) => ({ id: u.id, nome: u.username })), [usuarios]);
  const bem = patrimonios.find((p) => p.id === form.bem);

  const mudar = (mudanca: Partial<Formulario>) => {
    setForm((f) => ({ ...f, ...mudanca }));
    setErros({});
  };

  function validar(): Erros {
    if (passo === 1) {
      if (!bem) return { bem: 'Selecione um patrimônio' };
      if (verificarTransferenciaPendente(bem.id))
        return { bem: 'Este patrimônio já possui uma transferência pendente' };
    }
    if (passo === 2)
      return {
        ...(!form.setor &&
          !form.responsavel && { setor: 'Escolha um novo setor ou um novo responsável' }),
        ...([...form.motivo.trim()].length < MINIMO && {
          motivo: `O motivo deve ter pelo menos ${MINIMO} caracteres`,
        }),
      };
    return {};
  }

  async function solicitar() {
    if (!bem || emCurso.current) return;
    emCurso.current = true;
    setGravando(true);
    setRecusa(null);
    try {
      await createTransferencia({
        patrimonio_id: bem.id,
        setor_origem_id: bem.setor_id ?? undefined,
        setor_destino_id: form.setor,
        responsavel_origem_id: bem.responsavel_id ?? undefined,
        responsavel_destino_id: form.responsavel,
        motivo: form.motivo.trim(),
      });
      toast.success('Transferência solicitada. Agora ela espera a aprovação.');
      aoFechar();
    } catch (err) {
      setRecusa(mensagemDeErro(err, 'Não foi possível solicitar a transferência.'));
    } finally {
      emCurso.current = false;
      setGravando(false);
    }
  }

  function avancar(evento: FormEvent) {
    evento.preventDefault();
    if (passo === 3) return void solicitar();
    const novos = validar();
    setErros(novos);
    if (Object.keys(novos).length === 0) return setPasso(passo + 1);
    requestAnimationFrame(() =>
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
    );
  }

  return (
    <Modal
      open
      size="lg"
      title="Nova transferência"
      onClose={() => {
        if (!gravando) aoFechar();
      }}
    >
      <form ref={formRef} noValidate onSubmit={avancar} className="space-y-4 text-sm text-conteudo">
        <p aria-live="polite" className="text-conteudo-muted">
          Passo {passo} de 3: {TITULOS[passo - 1]}
        </p>
        {recusa && <Alert variant="danger">{recusa}</Alert>}

        {passo === 1 &&
          (loading ? (
            <Carregando />
          ) : bens.length === 0 ? (
            <Alert variant="info">
              {qualquerBem
                ? 'Não há patrimônio ativo para transferir.'
                : 'Você não tem patrimônio ativo no seu nome para transferir.'}
            </Alert>
          ) : (
            <SeletorDaLista
              rotulo="Patrimônio *"
              itens={bens}
              valor={form.bem}
              erro={erros.bem}
              // Outro bem tem outro setor e outro responsável: o destino recomeça.
              aoMudar={(id) => mudar({ bem: id, setor: undefined, responsavel: undefined })}
            />
          ))}

        {bem && passo < 3 && (
          <Ficha
            linhas={[
              ...(passo === 2 ? ([['Patrimônio', bem.nome]] as [string, string][]) : []),
              ['Setor atual', nomes.setor(bem.setor_id)],
              ['Responsável atual', nomes.pessoa(bem.responsavel_id)],
            ]}
          />
        )}

        {passo === 2 && bem && (
          <>
            <p className="text-conteudo-muted">Mude o setor, o responsável ou os dois.</p>
            <SeletorDaLista
              rotulo="Novo setor"
              vazio="Manter setor atual"
              itens={setores.filter((s) => s.id !== bem.setor_id)}
              valor={form.setor}
              erro={erros.setor}
              aoMudar={(setor) => mudar({ setor })}
            />
            <SeletorDaLista
              rotulo="Novo responsável"
              vazio="Manter responsável atual"
              itens={pessoas.filter((p) => p.id !== bem.responsavel_id)}
              valor={form.responsavel}
              aoMudar={(responsavel) => mudar({ responsavel })}
            />
            <Textarea
              label="Motivo *"
              className="max-sm:text-base"
              rows={3}
              value={form.motivo}
              error={erros.motivo}
              onChange={(e) => mudar({ motivo: e.target.value })}
            />
          </>
        )}

        {passo === 3 && bem && (
          <>
            <Ficha
              linhas={[
                ['Patrimônio', bem.nome],
                ['Número de série', bem.numero_serie],
                ['Setor', deParaTexto(bem.setor_id, form.setor ?? bem.setor_id, nomes.setor)],
                ['Responsável', deParaTexto(
                    bem.responsavel_id,
                    form.responsavel ?? bem.responsavel_id,
                    nomes.pessoa,
                  )],
                ['Motivo', form.motivo.trim()],
              ]}
            />
            <p className="text-conteudo-muted">
              O bem só muda de lugar depois que a transferência for aprovada e efetivada.
            </p>
          </>
        )}

        <ModalFooter className="flex-wrap">
          <Button
            type="button"
            variant="secondary"
            disabled={gravando}
            onClick={passo === 1 ? aoFechar : () => setPasso(passo - 1)}
          >
            {passo === 1 ? 'Cancelar' : 'Voltar'}
          </Button>
          {(passo > 1 || bens.length > 0) && (
            <Button
              type="submit"
              loading={gravando}
              // O clique duplo em "Avançar" cairia em "Solicitar", no mesmo lugar.
              onClick={(e) => {
                if (e.detail > 1) e.preventDefault();
              }}
            >
              {passo === 3 ? 'Solicitar transferência' : 'Avançar'}
            </Button>
          )}
        </ModalFooter>
      </form>
    </Modal>
  );
}
