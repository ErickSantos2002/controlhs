/**
 * Tipos TypeScript para o módulo de Baixas Patrimoniais
 * Sistema ControlHS
 *
 * Baixa = Registro de descarte, perda, venda ou doação de patrimônio
 */

// ========================================
// INTERFACES PRINCIPAIS
// ========================================

/**
 * Interface principal da Baixa
 * Representa uma baixa patrimonial (descarte, perda, venda, doação)
 */
export interface Baixa {
  id: number;
  patrimonio_id: number;
  tipo: TipoBaixa;
  motivo: string;
  aprovado_por?: number;
  data_aprovacao?: string;
  rejeitado_por?: number;
  data_rejeicao?: string;
  motivo_rejeicao?: string;
  observacoes?: string;
  data_baixa?: string;
  criado_em?: string;
  atualizado_em?: string;
}

/**
 * Interface para criação de nova baixa
 * Payload enviado para POST /baixas/
 */
export interface BaixaCreate {
  patrimonio_id: number;
  tipo: string;
  motivo: string;
  aprovado_por?: number;
}

/**
 * Interface para aprovar baixa
 */
export interface BaixaAprovar {
  observacoes?: string;
}

/**
 * Interface para rejeitar baixa
 */
export interface BaixaRejeitar {
  motivo_rejeicao: string;
}

// ========================================
// ENUMS E TYPES
// ========================================

/**
 * Tipos de baixa possíveis
 */
export type TipoBaixa = 'descarte' | 'perda' | 'venda' | 'doacao';

/**
 * Status calculado da baixa
 */
export type BaixaStatus = 'pendente' | 'aprovada' | 'rejeitada';

// ========================================
// INTERFACES DO CONTEXT
// ========================================

/**
 * Interface do BaixasContext
 */
export interface BaixasContextData {
  // Dados principais
  baixas: Baixa[];

  // Estados
  loading: boolean;
  atualizando: boolean;
  error: string | null;

  // Funções CRUD
  createBaixa: (data: BaixaCreate) => Promise<void>;

  // Funções especiais
  aprovarBaixa: (id: number, observacoes?: string) => Promise<void>;
  rejeitarBaixa: (id: number, motivo: string) => Promise<void>;

  // Funções de verificação
  podeAprovar: (baixa: Baixa) => boolean;

  // Atualização
  refreshData: () => Promise<void>;
  atualizar: () => Promise<void>;
}

// ========================================
// CONSTANTES E LABELS
// ========================================

/**
 * Labels para tipos de baixa
 */
export const TIPO_BAIXA_LABELS: Record<TipoBaixa, string> = {
  descarte: 'Descarte',
  perda: 'Perda',
  venda: 'Venda',
  doacao: 'Doação',
};

/**
 * Helper: Calcula status da baixa
 */
export function calcularStatusBaixa(b: Baixa): BaixaStatus {
  if (b.rejeitado_por || b.data_rejeicao) {
    return 'rejeitada';
  }
  if (b.aprovado_por || b.data_aprovacao) {
    return 'aprovada';
  }
  return 'pendente';
}
