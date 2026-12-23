/**
 * Tipos TypeScript para o módulo de Patrimônios
 * Sistema ControlHS
 */

// ========================================
// INTERFACES PRINCIPAIS
// ========================================

/**
 * Interface principal do Patrimônio
 * Representa um bem patrimonial completo retornado pela API
 */
export interface Patrimonio {
  id: number;
  nome: string;
  descricao?: string;
  numero_serie?: string;
  categoria_id?: number;
  setor_id?: number;
  responsavel_id?: number;
  data_aquisicao?: string; // formato: YYYY-MM-DD
  valor_aquisicao?: number;
  valor_atual?: number;
  status?: 'ativo' | 'manutencao' | 'baixado';
  criado_em?: string;
  atualizado_em?: string;
}

/**
 * Interface para criação de novo patrimônio
 * Payload enviado para POST /patrimonios/
 */
export interface PatrimonioCreate {
  nome: string; // obrigatório
  descricao?: string;
  numero_serie?: string;
  categoria_id?: number;
  setor_id?: number;
  responsavel_id?: number;
  data_aquisicao?: string;
  valor_aquisicao?: number;
  valor_atual?: number;
  status?: 'ativo' | 'manutencao' | 'baixado';
}

/**
 * Interface para atualização de patrimônio
 * Payload enviado para PUT /patrimonios/{id}
 */
export interface PatrimonioUpdate {
  nome?: string;
  descricao?: string;
  numero_serie?: string;
  categoria_id?: number;
  setor_id?: number;
  responsavel_id?: number;
  data_aquisicao?: string;
  valor_aquisicao?: number;
  valor_atual?: number;
  status?: 'ativo' | 'manutencao' | 'baixado';
}

// ========================================
// INTERFACES DE APOIO
// ========================================

/**
 * Interface da Categoria
 */
export interface Categoria {
  id: number;
  nome: string;
  descricao?: string;
  criado_em?: string;
  atualizado_em?: string;
}

/**
 * Interface do Setor
 */
export interface Setor {
  id: number;
  nome: string;
  descricao?: string;
  criado_em?: string;
  atualizado_em?: string;
}

/**
 * Interface do Usuário
 */
export interface Usuario {
  id: number;
  username: string;
  setor_id?: number | null;
  role?: {
    id: number;
    name: string;
  };
  created_at?: string;
}

// ========================================
// INTERFACES DO CONTEXT
// ========================================

/**
 * Interface do PatrimoniosContext
 */
export interface PatrimoniosContextData {
  // Dados principais
  patrimonios: Patrimonio[];
  categorias: Categoria[];
  setores: Setor[];
  usuarios: Usuario[];

  // Estados
  /** Primeira carga: ainda não há nada para mostrar. */
  loading: boolean;
  /** Buscando de novo, com o dado anterior na tela. */
  atualizando: boolean;
  error: string | null;

  // Funções CRUD
  createPatrimonio: (data: PatrimonioCreate) => Promise<Patrimonio>;
  updatePatrimonio: (id: number, data: PatrimonioUpdate) => Promise<Patrimonio>;
  deletePatrimonio: (id: number) => Promise<void>;
  /** Busca de novo, mesmo com uma busca em andamento. */
  refreshData: () => Promise<void>;
  /** Busca por trás, ao entrar na tela. */
  atualizar: () => Promise<void>;
}
