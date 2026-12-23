import { useMemo, useState, type ReactNode } from 'react';
import { ArrowRightLeft, PackageMinus } from 'lucide-react';
import { useBaixas } from '../../context/BaixasContext';
import { usePatrimonios } from '../../context/PatrimoniosContext';
import { useTransferencias } from '../../context/TransferenciasContext';
import { dataEHora } from '../../lib/datas';
import { montarHistorico, type Movimento } from '../../lib/historicoDoBem';
import { calcularStatusBaixa, TIPO_BAIXA_LABELS } from '../../types/baixas.types';
import type { Baixa } from '../../types/baixas.types';
import { calcularStatusTransferencia } from '../../types/transferencias.types';
import type { Transferencia } from '../../types/transferencias.types';
import BaixaDetalhes from '../BaixaDetalhes';
import { Carregando } from '../Carregando';
import { SeloDeStatus } from '../SeloDeStatus';
import TransferenciaDetalhes from '../TransferenciaDetalhes';
import { Alert, Button } from '../ui';

/** Transferências e baixas de um bem. Só para ver: decidir é na tela de cada uma. */
export function HistoricoDoBem({ bemId }: { bemId: number }) {
  const transf = useTransferencias();
  const baixas = useBaixas();
  const [aberto, setAberto] = useState<Movimento | null>(null);

  const movimentos = useMemo(
    () => montarHistorico(bemId, transf.transferencias, baixas.baixas),
    [bemId, transf.transferencias, baixas.baixas],
  );

  // Faltando uma das duas, o histórico estaria incompleto sem dizer.
  const erro = transf.error ?? baixas.error;
  if (erro)
    return (
      <Alert variant="danger">
        <p>{erro}</p>
        <Button
          size="sm"
          variant="secondary"
          className="mt-3"
          onClick={() => {
            void transf.refreshData();
            void baixas.refreshData();
          }}
        >
          Tentar novamente
        </Button>
      </Alert>
    );
  if (transf.loading || baixas.loading) return <Carregando />;
  if (movimentos.length === 0)
    return (
      <p className="rounded-xl border border-dashed border-borda-control p-8 text-center text-sm text-conteudo-muted">
        Este bem ainda não teve transferência nem baixa.
      </p>
    );

  const fechar = () => setAberto(null);
  return (
    <>
      <ol className="space-y-3">
        {movimentos.map((m) => (
          <li
            key={`${m.tipo}-${m.dado.id}`}
            className="space-y-2 rounded-xl border border-borda bg-surface p-4 text-sm text-conteudo"
          >
            {m.tipo === 'transferencia' ? (
              <LinhaDaTransferencia dado={m.dado} />
            ) : (
              <LinhaDaBaixa dado={m.dado} />
            )}
            <Button
              size="sm"
              variant="ghost"
              className="-ml-3"
              aria-label={`Ver detalhes da ${m.tipo === 'baixa' ? 'baixa' : 'transferência'} #${m.dado.id}`}
              onClick={() => setAberto(m)}
            >
              Ver detalhes
            </Button>
          </li>
        ))}
      </ol>

      {/* Sem as funções de aprovar, rejeitar e efetivar, os botões não aparecem. */}
      <TransferenciaDetalhes
        isOpen={aberto?.tipo === 'transferencia'}
        onClose={fechar}
        transferencia={aberto?.tipo === 'transferencia' ? aberto.dado : null}
      />
      <BaixaDetalhes
        isOpen={aberto?.tipo === 'baixa'}
        onClose={fechar}
        baixa={aberto?.tipo === 'baixa' ? aberto.dado : null}
      />
    </>
  );
}

function useNomes() {
  const { usuarios, setores } = usePatrimonios();
  return {
    pessoa: (id?: number | null) =>
      id ? (usuarios.find((u) => u.id === id)?.username ?? `#${id}`) : '—',
    setor: (id?: number | null) =>
      id ? (setores.find((s) => s.id === id)?.nome ?? `#${id}`) : '—',
  };
}

function LinhaDaTransferencia({ dado: t }: { dado: Transferencia }) {
  const { pessoa, setor } = useNomes();
  const status = calcularStatusTransferencia(t);
  return (
    <>
      <Titulo icone={<ArrowRightLeft className="h-4 w-4" />} quando={t.criado_em ?? t.data_transferencia}>
        Transferência <SeloDeStatus dominio="transferencia" status={status} />
      </Titulo>
      <Campo rotulo="Setor">
        {setor(t.setor_origem_id)} → {setor(t.setor_destino_id)}
      </Campo>
      <Campo rotulo="Responsável">
        {pessoa(t.responsavel_origem_id)} → {pessoa(t.responsavel_destino_id)}
      </Campo>
      {t.motivo && <Campo rotulo="Motivo">{t.motivo}</Campo>}
      {t.motivo_rejeicao && <Campo rotulo="Motivo da rejeição">{t.motivo_rejeicao}</Campo>}
      <p className="text-xs text-conteudo-muted">
        {t.solicitante_id && `Pedida por ${pessoa(t.solicitante_id)}`}
        {t.solicitante_id && t.aprovado_por && ' · '}
        {/* A API guarda em `aprovado_por` também quem rejeitou. */}
        {t.aprovado_por &&
          `${status === 'rejeitada' ? 'Rejeitada' : 'Aprovada'} por ${pessoa(t.aprovado_por)}`}
      </p>
    </>
  );
}

function LinhaDaBaixa({ dado: b }: { dado: Baixa }) {
  const { pessoa } = useNomes();
  return (
    <>
      <Titulo icone={<PackageMinus className="h-4 w-4" />} quando={b.criado_em ?? b.data_baixa}>
        Baixa por {(TIPO_BAIXA_LABELS[b.tipo] ?? b.tipo).toLowerCase()}{' '}
        <SeloDeStatus dominio="baixa" status={calcularStatusBaixa(b)} />
      </Titulo>
      <Campo rotulo="Motivo">{b.motivo}</Campo>
      {b.motivo_rejeicao && <Campo rotulo="Motivo da rejeição">{b.motivo_rejeicao}</Campo>}
      {/* A API não registra quem pediu a baixa. */}
      {b.rejeitado_por ? (
        <p className="text-xs text-conteudo-muted">Rejeitada por {pessoa(b.rejeitado_por)}</p>
      ) : (
        b.aprovado_por && (
          <p className="text-xs text-conteudo-muted">Aprovada por {pessoa(b.aprovado_por)}</p>
        )
      )}
    </>
  );
}

function Titulo({
  icone,
  quando,
  children,
}: {
  icone: ReactNode;
  quando?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <h3 className="flex flex-wrap items-center gap-2 font-semibold text-conteudo-heading">
        <span className="text-conteudo-muted" aria-hidden>
          {icone}
        </span>
        {children}
      </h3>
      <span className="text-xs text-conteudo-muted">{dataEHora(quando)}</span>
    </div>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <p className="break-words">
      <span className="text-conteudo-muted">{rotulo}: </span>
      {children}
    </p>
  );
}
