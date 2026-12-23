import type { Baixa } from '../types/baixas.types';
import type { Transferencia } from '../types/transferencias.types';

export type Movimento =
  | { tipo: 'transferencia'; quando: string; dado: Transferencia }
  | { tipo: 'baixa'; quando: string; dado: Baixa };

/** Tudo o que aconteceu com um bem, do mais recente para o mais antigo. */
export function montarHistorico(
  bemId: number,
  transferencias: Transferencia[],
  baixas: Baixa[],
): Movimento[] {
  const movimentos: Movimento[] = [
    ...transferencias.map((dado) => ({
      tipo: 'transferencia' as const,
      quando: dado.criado_em || dado.data_transferencia || '',
      dado,
    })),
    ...baixas.map((dado) => ({
      tipo: 'baixa' as const,
      quando: dado.criado_em || dado.data_baixa || '',
      dado,
    })),
  ];
  return movimentos
    .filter((m) => m.dado.patrimonio_id === bemId)
    .sort((a, b) => (Date.parse(b.quando) || 0) - (Date.parse(a.quando) || 0));
}
