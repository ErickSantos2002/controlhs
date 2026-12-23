import { usePatrimonios } from '../context/PatrimoniosContext';
import { useTransferencias } from '../context/TransferenciasContext';
import { useNomes } from '../hooks/useNomes';
import { mostrarIdDoBem } from '../lib/conferencia';
import { dataEHora } from '../lib/datas';
import { emReais } from '../lib/patrimonios';
import { deParaTexto } from '../lib/transferencias';
import {
  calcularStatusTransferencia,
  type Transferencia,
  type TransferenciaStatus,
} from '../types/transferencias.types';
import { Ficha } from './Ficha';
import { SeloDeStatus } from './SeloDeStatus';
import { Button, Modal, ModalFooter } from './ui';

interface TransferenciaDetalhesProps {
  /** Nula deixa a janela fechada. */
  transferencia: Transferencia | null;
  aoFechar: () => void;
  /** Sem as duas funções, a janela é só para ver. */
  aoDecidir?: (decisao: 'aprovar' | 'rejeitar') => void;
  aoEfetivar?: () => void;
}

const EXPLICACAO: Record<TransferenciaStatus, string> = {
  pendente: 'Aguarda a decisão de um gestor ou administrador.',
  aprovada: 'Falta efetivar: só então o bem muda de setor e de responsável.',
  concluida: 'O bem já está no novo destino.',
  rejeitada: 'O bem ficou como estava.',
};

export default function TransferenciaDetalhes(props: TransferenciaDetalhesProps) {
  return props.transferencia && <Janela {...props} t={props.transferencia} />;
}

function Janela({
  t,
  aoFechar,
  aoDecidir,
  aoEfetivar,
}: TransferenciaDetalhesProps & { t: Transferencia }) {
  const { patrimonios } = usePatrimonios();
  const { podeAprovar, podeEfetivar } = useTransferencias();
  const nomes = useNomes();
  const status = calcularStatusTransferencia(t);
  const bem = patrimonios.find((p) => p.id === t.patrimonio_id);
  const decide = aoDecidir && status === 'pendente' && podeAprovar(t);

  return (
    <Modal open size="xl" title={`Transferência #${t.id}`} onClose={aoFechar}>
      <div className="space-y-5 text-sm text-conteudo">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <SeloDeStatus dominio="transferencia" status={status} />
          <p>{EXPLICACAO[status]}</p>
        </div>

        <Ficha
          titulo="Patrimônio"
          linhas={[
            ['Nome', nomes.bem(t.patrimonio_id)],
            ['ID', mostrarIdDoBem(t.patrimonio_id)],
            ['Número de série', nomes.serie(t.patrimonio_id)],
            ['Valor atual', bem && emReais(bem.valor_atual ?? 0)],
          ]}
        />
        <Ficha
          titulo="Movimentação"
          linhas={[
            ['Setor', deParaTexto(t.setor_origem_id, t.setor_destino_id, nomes.setor)],
            [
              'Responsável',
              deParaTexto(t.responsavel_origem_id, t.responsavel_destino_id, nomes.pessoa),
            ],
            ['Motivo', t.motivo],
          ]}
        />
        <Ficha
          titulo="Andamento"
          linhas={[
            [
              t.solicitante_id ? `Pedida por ${nomes.pessoa(t.solicitante_id)}` : 'Pedida',
              dataEHora(t.criado_em ?? t.data_transferencia),
            ],
            // Na rejeição, a API guarda a data e o motivo, mas não quem rejeitou.
            status === 'rejeitada'
              ? ['Rejeitada', dataEHora(t.data_aprovacao)]
              : [
                  `Aprovada por ${nomes.pessoa(t.aprovado_por)}`,
                  t.aprovado_por && dataEHora(t.data_aprovacao),
                ],
            ['Motivo da rejeição', t.motivo_rejeicao],
            ['Observações', t.observacoes],
            ['Efetivada', t.efetivada && dataEHora(t.data_efetivacao)],
          ]}
        />

        <ModalFooter className="flex-wrap">
          <Button type="button" variant="secondary" onClick={aoFechar}>
            Fechar
          </Button>
          {decide && (
            <>
              <Button type="button" variant="danger" onClick={() => aoDecidir('rejeitar')}>
                Rejeitar
              </Button>
              <Button type="button" onClick={() => aoDecidir('aprovar')}>
                Aprovar
              </Button>
            </>
          )}
          {aoEfetivar && podeEfetivar(t) && (
            <Button type="button" onClick={aoEfetivar}>
              Efetivar
            </Button>
          )}
        </ModalFooter>
      </div>
    </Modal>
  );
}
