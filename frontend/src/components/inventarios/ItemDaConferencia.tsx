import { memo, useEffect, useRef } from 'react';
import { MessageSquarePlus, Pencil } from 'lucide-react';
import { mostrarIdDoBem } from '../../lib/conferencia';
import { cn } from '../../lib/utils';
import type { ItemInventario, SituacaoItem } from '../../types/inventarios.types';
import { SeloDeStatus, STATUS } from '../SeloDeStatus';
import { Button, Textarea } from '../ui';

const OPCOES = ['encontrado', 'nao_encontrado', 'divergencia', 'conferido'] as const;

const MARCADO = {
  encontrado: 'border-success bg-tint-success text-on-tint-success',
  nao_encontrado: 'border-danger bg-tint-danger text-on-tint-danger',
  divergencia: 'border-warning bg-tint-warning text-on-tint-warning',
  conferido: 'border-info bg-tint-info text-on-tint-info',
} satisfies Record<(typeof OPCOES)[number], string>;

interface ItemDaConferenciaProps {
  item: ItemInventario;
  podeEditar: boolean;
  gravando: boolean;
  /** Texto ainda não salvo. Definido, a observação está aberta. */
  rascunho: string | undefined;
  aoMarcar: (item: ItemInventario, situacao: SituacaoItem) => void;
  aoRascunhar: (itemId: number, texto: string | undefined) => void;
  aoSalvarObservacao: (item: ItemInventario, texto: string) => void;
}

/**
 * Um bem da sessão. É memorizado porque a lista pode ter centenas deles e cada
 * tecla na busca redesenha a página.
 */
export const ItemDaConferencia = memo(function ItemDaConferencia({
  item,
  podeEditar,
  gravando,
  rascunho,
  aoMarcar,
  aoRascunhar,
  aoSalvarObservacao,
}: ItemDaConferenciaProps) {
  const nome = item.patrimonio?.nome ?? 'Bem sem nome';
  const serie = item.patrimonio?.numero_serie;
  const aberta = podeEditar && rascunho !== undefined;

  // O foco só vai para o texto quando a pessoa pediu a observação. Aberta pela
  // Divergência, roubaria o foco e a próxima etiqueta lida cairia no texto.
  const campo = useRef<HTMLTextAreaElement>(null);
  const pediu = useRef(false);
  useEffect(() => {
    if (aberta && pediu.current) campo.current?.focus();
    pediu.current = false;
  }, [aberta]);

  return (
    <li data-bem={item.patrimonio_id} className="space-y-3 rounded-xl border border-borda bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-medium text-conteudo-heading">
            <span className="mr-2 font-mono text-sm text-conteudo-muted">
              {mostrarIdDoBem(item.patrimonio_id)}
            </span>
            <span data-nome>{nome}</span>
          </p>
          {serie && <p className="break-words text-sm text-conteudo-muted">SN {serie}</p>}
        </div>
        <div className="flex items-center gap-2 text-xs text-conteudo-muted">
          {item.data_conferencia && (
            <span>{new Date(item.data_conferencia).toLocaleDateString('pt-BR')}</span>
          )}
          <SeloDeStatus dominio="itemInventario" status={item.situacao} />
        </div>
      </div>

      {podeEditar && (
        <div
          role="group"
          aria-label={`Situação de ${nome}`}
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {OPCOES.map((situacao) => {
            const marcado = item.situacao === situacao;
            return (
              <button
                key={situacao}
                type="button"
                aria-pressed={marcado}
                disabled={gravando}
                onClick={() => aoMarcar(item, situacao)}
                className={cn(
                  'min-h-11 rounded-lg border px-3 py-2 text-sm font-medium leading-tight transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action',
                  'disabled:cursor-not-allowed disabled:opacity-60',
                  marcado
                    ? MARCADO[situacao]
                    : 'border-borda bg-surface text-conteudo hover:bg-surface-elevated',
                )}
              >
                {STATUS.itemInventario[situacao].rotulo}
              </button>
            );
          })}
        </div>
      )}

      {!aberta && item.observacoes && (
        <p className="whitespace-pre-wrap break-words text-sm text-conteudo">{item.observacoes}</p>
      )}

      {podeEditar && !aberta && (
        <Button
          type="button"
          variant="ghost"
          className="-mb-2 -ml-4 min-h-11"
          icon={
            item.observacoes ? (
              <Pencil size={16} aria-hidden="true" />
            ) : (
              <MessageSquarePlus size={16} aria-hidden="true" />
            )
          }
          onClick={() => {
            pediu.current = true;
            aoRascunhar(item.id, item.observacoes ?? '');
          }}
        >
          {item.observacoes ? 'Editar observação' : 'Observação'}
        </Button>
      )}

      {aberta && (
        <div className="space-y-2">
          <Textarea
            ref={campo}
            label="Observação"
            rows={2}
            className="max-sm:text-base"
            value={rascunho}
            onChange={(e) => aoRascunhar(item.id, e.target.value)}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              className="min-h-11"
              disabled={gravando}
              onClick={() => aoRascunhar(item.id, undefined)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="min-h-11"
              loading={gravando}
              onClick={() => aoSalvarObservacao(item, rascunho)}
            >
              Salvar
            </Button>
          </div>
        </div>
      )}
    </li>
  );
});
