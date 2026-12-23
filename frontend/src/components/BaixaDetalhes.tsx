import { useCallback, useRef } from 'react';
import { useBaixas } from '../context/BaixasContext';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { useNomes } from '../hooks/useNomes';
import { rotuloDoTipo } from '../lib/baixas';
import { mostrarIdDoBem } from '../lib/conferencia';
import { dataEHora } from '../lib/datas';
import { emReais } from '../lib/patrimonios';
import { calcularStatusBaixa, type Baixa, type BaixaStatus } from '../types/baixas.types';
import { AnexosSection } from './AnexosSection';
import { Ficha } from './Ficha';
import { SeloDeStatus } from './SeloDeStatus';
import { Button, Modal, ModalFooter } from './ui';

interface BaixaDetalhesProps {
  /** Nula deixa a janela fechada. */
  baixa: Baixa | null;
  aoFechar: () => void;
  /** Sem a função, a janela é só para ver. */
  aoDecidir?: (decisao: 'aprovar' | 'rejeitar') => void;
}

const EXPLICACAO: Record<BaixaStatus, string> = {
  pendente: 'Aguarda a decisão de um administrador.',
  aprovada: 'O bem consta como baixado.',
  rejeitada: 'O bem ficou como estava.',
};

export default function BaixaDetalhes(props: BaixaDetalhesProps) {
  return props.baixa && <Janela {...props} b={props.baixa} />;
}

function Janela({ b, aoFechar, aoDecidir }: BaixaDetalhesProps & { b: Baixa }) {
  const { patrimonios } = usePatrimonios();
  const { podeAprovar } = useBaixas();
  const nomes = useNomes();
  const status = calcularStatusBaixa(b);
  const bem = patrimonios.find((p) => p.id === b.patrimonio_id);

  // O Esc chega a todas as janelas abertas, e a esta primeiro: com a pergunta
  // de excluir anexo na frente, só a pergunta fecha.
  const perguntando = useRef(false);
  const aoAbrirJanela = useCallback((aberta: boolean) => {
    perguntando.current = aberta;
  }, []);

  return (
    <Modal
      open
      size="xl"
      title={`Baixa #${b.id}`}
      onClose={() => {
        if (!perguntando.current) aoFechar();
      }}
    >
      <div className="space-y-5 text-sm text-conteudo">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <SeloDeStatus dominio="baixa" status={status} />
          <p>{EXPLICACAO[status]}</p>
        </div>

        <Ficha
          titulo="Patrimônio"
          linhas={[
            ['Nome', nomes.bem(b.patrimonio_id)],
            ['ID', mostrarIdDoBem(b.patrimonio_id)],
            ['Número de série', nomes.serie(b.patrimonio_id)],
            ['Valor atual', bem && emReais(bem.valor_atual ?? 0)],
          ]}
        />
        <Ficha
          titulo="Pedido"
          linhas={[
            ['Tipo', rotuloDoTipo(b.tipo)],
            ['Motivo', b.motivo],
            // A API não registra quem pediu.
            ['Pedida em', dataEHora(b.criado_em ?? b.data_baixa)],
          ]}
        />
        {status !== 'pendente' && (
          <Ficha
            titulo="Decisão"
            linhas={[
              status === 'aprovada'
                ? [`Aprovada por ${nomes.pessoa(b.aprovado_por)}`, dataEHora(b.data_aprovacao)]
                : [`Rejeitada por ${nomes.pessoa(b.rejeitado_por)}`, dataEHora(b.data_rejeicao)],
              ['Motivo da rejeição', b.motivo_rejeicao],
              ['Observações', b.observacoes],
            ]}
          />
        )}

        <AnexosSection baixaId={b.id} aoAbrirJanela={aoAbrirJanela} />

        <ModalFooter className="flex-wrap">
          <Button type="button" variant="secondary" onClick={aoFechar}>
            Fechar
          </Button>
          {aoDecidir && status === 'pendente' && podeAprovar(b) && (
            <>
              <Button type="button" variant="danger" onClick={() => aoDecidir('rejeitar')}>
                Rejeitar
              </Button>
              <Button type="button" onClick={() => aoDecidir('aprovar')}>
                Aprovar
              </Button>
            </>
          )}
        </ModalFooter>
      </div>
    </Modal>
  );
}
