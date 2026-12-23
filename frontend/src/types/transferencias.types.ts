/**
 * Tipos TypeScript para o módulo de Transferências
 * Sistema ControlHS
 * 
 * 🆕 ATUALIZADO: Novos campos da API
 * - solicitante_id, efetivada, data_efetivacao
 * - motivo_rejeicao, data_aprovacao, observacoes
 */

// ========================================
// INTERFACES PRINCIPAIS
// ========================================

/**
 * Interface principal da Transferência
 * Representa uma movimentação de patrimônio entre setores/responsáveis
 */
export interface Transferencia {
  id: number;
  patrimonio_id: number;
  setor_origem_id?: number;
  setor_destino_id?: number;
  responsavel_origem_id?: number;
  responsavel_destino_id?: number;
  
  // 🆕 NOVOS CAMPOS DA API
  solicitante_id?: number;           // Quem solicitou a transferência
  efetivada: boolean;                 // Se foi efetivada (campo fixo para status)
  data_efetivacao?: string;           // Quando foi efetivada
  motivo_rejeicao?: string;           // Motivo da rejeição (se rejeitada)
  data_aprovacao?: string;            // Quando foi aprovada/rejeitada
  observacoes?: string;               // Observações do aprovador
  
  // Campos existentes
  aprovado_por?: number;
  data_transferencia?: string;
  motivo?: string;
  criado_em?: string;
  atualizado_em?: string;
}

/**
 * Interface para criação de nova transferência
 * Payload enviado para POST /transferencias/
 */
export interface TransferenciaCreate {
  patrimonio_id: number;
  setor_origem_id?: number;
  setor_destino_id?: number;
  responsavel_origem_id?: number;
  responsavel_destino_id?: number;
  motivo: string;
  observacoes?: string;
  // 🆕 solicitante_id é preenchido automaticamente pela API
}

/**
 * 🆕 Interface para aprovar transferência
 * Payload enviado para POST /transferencias/{id}/aprovar
 */
export interface TransferenciaAprovar {
  observacoes?: string;
  efetivar_automaticamente?: boolean;
}

/**
 * 🆕 Interface para rejeitar transferência
 * Payload enviado para POST /transferencias/{id}/rejeitar
 */
export interface TransferenciaRejeitar {
  motivo_rejeicao: string;          // Obrigatório
}

/**
 * Status calculado da transferência
 * ✅ Agora baseado em campos fixos (não compara mais com patrimônio)
 */
export type TransferenciaStatus =
  | 'pendente'      // aprovado_por = null, motivo_rejeicao = null, efetivada = false
  | 'aprovada'      // aprovado_por != null, efetivada = false, motivo_rejeicao = null
  | 'concluida'     // efetivada = true
  | 'rejeitada';    // motivo_rejeicao != null

// ========================================
// INTERFACES DO CONTEXT
// ========================================

/**
 * Interface do TransferenciasContext
 */
export interface TransferenciasContextData {
  // Dados principais
  transferencias: Transferencia[];

  // Estados
  loading: boolean;
  atualizando: boolean;
  error: string | null;

  // Funções CRUD
  createTransferencia: (data: TransferenciaCreate) => Promise<void>;
  deleteTransferencia: (id: number) => Promise<void>;

  // Funções especiais
  aprovarTransferencia: (
    id: number,
    observacoes?: string,
    efetivarAutomaticamente?: boolean,
  ) => Promise<void>;
  rejeitarTransferencia: (id: number, motivo: string) => Promise<void>;
  efetivarTransferencia: (id: number) => Promise<void>;

  // Funções de verificação
  podeAprovar: (transferencia: Transferencia) => boolean;
  podeEfetivar: (transferencia: Transferencia) => boolean;
  verificarTransferenciaPendente: (patrimonio_id: number) => boolean;

  // Atualização
  refreshData: () => Promise<void>;
  atualizar: () => Promise<void>;
}

/**
 * Helper: Calcula status da transferência
 * ✅ Nova lógica baseada em campos fixos
 */
export function calcularStatusTransferencia(t: Transferencia): TransferenciaStatus {
  // 1. Rejeitada tem prioridade
  if (t.motivo_rejeicao) {
    return 'rejeitada';
  }
  
  // 2. Se foi efetivada, está concluída
  if (t.efetivada) {
    return 'concluida';
  }
  
  // 3. Se tem aprovador, está aprovada
  if (t.aprovado_por) {
    return 'aprovada';
  }
  
  // 4. Caso contrário, pendente
  return 'pendente';
}