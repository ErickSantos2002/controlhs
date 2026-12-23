import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useBaixas } from '../context/BaixasContext';
import { useTransferencias } from '../context/TransferenciasContext';
import { useNomes } from '../hooks/useNomes';
import { rotuloDoTipo } from '../lib/baixas';
import { mostrarIdDoBem } from '../lib/conferencia';
import { mensagemDeErro } from '../lib/erros';
import { deParaTexto } from '../lib/transferencias';
import type { Baixa } from '../types/baixas.types';
import type { Transferencia } from '../types/transferencias.types';
import { Alert, Button, Checkbox, Modal, ModalFooter, Textarea } from './ui';

export type Pedido =
  | { tipo: 'transferencia'; dado: Transferencia }
  | { tipo: 'baixa'; dado: Baixa };
export type Decisao = 'aprovar' | 'rejeitar';

interface DecisaoModalProps {
  /** Nulo deixa a janela fechada. */
  pedido: Pedido | null;
  decisao: Decisao;
  aoFechar: () => void;
}

/** O mínimo que a API exige na transferência; na baixa, a regra é só daqui. */
const MINIMO = 10;

/** Aprovar ou rejeitar uma transferência ou uma baixa. */
export function DecisaoModal({ pedido, decisao, aoFechar }: DecisaoModalProps) {
  if (!pedido) return null;
  // A `key` faz cada pedido começar em branco.
  return (
    <Janela
      key={`${pedido.tipo}-${pedido.dado.id}-${decisao}`}
      pedido={pedido}
      decisao={decisao}
      aoFechar={aoFechar}
    />
  );
}

function Janela({ pedido, decisao, aoFechar }: DecisaoModalProps & { pedido: Pedido }) {
  const transferencias = useTransferencias();
  const baixas = useBaixas();
  const [texto, setTexto] = useState('');
  const [efetivar, setEfetivar] = useState(false);
  const [erroDoMotivo, setErroDoMotivo] = useState<string>();
  const [recusa, setRecusa] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  /** Vale já no segundo clique, antes de o botão ser desenhado desabilitado. */
  const emCurso = useRef(false);

  const { id } = pedido.dado;
  const ehTransferencia = pedido.tipo === 'transferencia';
  const nome = ehTransferencia ? 'transferência' : 'baixa';
  const aprovando = decisao === 'aprovar';
  const verbo = aprovando ? 'Aprovar' : 'Rejeitar';

  function gravar(limpo: string): Promise<void> {
    if (ehTransferencia)
      return aprovando
        ? transferencias.aprovarTransferencia(id, limpo || undefined, efetivar)
        : transferencias.rejeitarTransferencia(id, limpo);
    return aprovando ? baixas.aprovarBaixa(id, limpo || undefined) : baixas.rejeitarBaixa(id, limpo);
  }

  async function decidir() {
    if (emCurso.current) return;
    const limpo = texto.trim();
    if (!aprovando && [...limpo].length < MINIMO) {
      setErroDoMotivo(`Explique o motivo em pelo menos ${MINIMO} caracteres.`);
      return;
    }
    emCurso.current = true;
    setGravando(true);
    setRecusa(null);
    try {
      await gravar(limpo);
      const feito = aprovando ? (efetivar ? 'aprovada e efetivada' : 'aprovada') : 'rejeitada';
      toast.success(`${ehTransferencia ? 'Transferência' : 'Baixa'} ${feito}.`);
      aoFechar();
    } catch (err) {
      setRecusa(mensagemDeErro(err, `Não foi possível ${decisao} a ${nome}.`));
      // Pode ter sido decidida por outra pessoa: a lista mostra como ficou.
      void (ehTransferencia ? transferencias : baixas).atualizar();
    } finally {
      emCurso.current = false;
      setGravando(false);
    }
  }

  return (
    <Modal
      open
      size="lg"
      title={`${verbo} ${nome} #${id}`}
      onClose={() => {
        if (!gravando) aoFechar();
      }}
    >
      <form
        noValidate
        className="space-y-4 text-sm text-conteudo"
        onSubmit={(e) => {
          e.preventDefault();
          void decidir();
        }}
      >
        {recusa && <Alert variant="danger">{recusa}</Alert>}
        <Resumo pedido={pedido} />

        {aprovando ? (
          <>
            <Textarea
              label="Observações (opcional)"
              className="max-sm:text-base"
              rows={3}
              value={texto}
              disabled={gravando}
              onChange={(e) => setTexto(e.target.value)}
            />
            {ehTransferencia && (
              <Checkbox
                label="Efetivar automaticamente"
                hint="O bem muda de setor e de responsável na hora."
                checked={efetivar}
                disabled={gravando}
                onChange={setEfetivar}
              />
            )}
            <p className="text-conteudo-muted">
              {!ehTransferencia
                ? 'Ao aprovar, o bem passa a constar como baixado.'
                : efetivar
                  ? 'A transferência é efetivada assim que você aprovar.'
                  : 'Depois de aprovada, a transferência fica aguardando a efetivação.'}
            </p>
          </>
        ) : (
          <>
            <Textarea
              label="Motivo da rejeição"
              className="max-sm:text-base"
              rows={4}
              value={texto}
              error={erroDoMotivo}
              disabled={gravando}
              onChange={(e) => {
                setTexto(e.target.value);
                setErroDoMotivo(undefined);
              }}
            />
            <p className="text-conteudo-muted">Não dá para desfazer. O bem fica como está.</p>
          </>
        )}

        <ModalFooter className="flex-wrap">
          <Button type="button" variant="secondary" disabled={gravando} onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" variant={aprovando ? 'primary' : 'danger'} loading={gravando}>
            {verbo}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

function Resumo({ pedido }: { pedido: Pedido }) {
  const nomes = useNomes();
  const { dado } = pedido;
  const linhas: [string, string][] = [
    ['Patrimônio', `${nomes.bem(dado.patrimonio_id)} (${mostrarIdDoBem(dado.patrimonio_id)})`],
    ...(pedido.tipo === 'transferencia'
      ? ([
          ['Setor', deParaTexto(pedido.dado.setor_origem_id, pedido.dado.setor_destino_id, nomes.setor)],
          [
            'Responsável',
            deParaTexto(
              pedido.dado.responsavel_origem_id,
              pedido.dado.responsavel_destino_id,
              nomes.pessoa,
            ),
          ],
        ] as [string, string][])
      : ([['Tipo', rotuloDoTipo(pedido.dado.tipo)]] as [string, string][])),
    ['Motivo', dado.motivo || '—'],
  ];
  return (
    <dl className="space-y-2 rounded-xl border border-borda bg-surface-elevated p-4">
      {linhas.map(([rotulo, valor]) => (
        <div key={rotulo} className="sm:flex sm:gap-3">
          <dt className="shrink-0 text-conteudo-muted sm:w-28">{rotulo}</dt>
          <dd className="min-w-0 whitespace-pre-line break-words">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}
