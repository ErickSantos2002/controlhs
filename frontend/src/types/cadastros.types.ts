/** Cadastros: categorias, setores e usuários. */

export interface Categoria {
  id: number;
  nome: string;
  descricao?: string | null;
  criado_em?: string;
  atualizado_em?: string;
}

export interface CategoriaCreate {
  nome: string;
  descricao?: string | null;
}

export type Setor = Categoria;
export type SetorCreate = CategoriaCreate;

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

export interface UsuarioCreate {
  username: string;
  password: string;
  role_name?: string;
  setor_id?: number;
  /** E-mail corporativo: é por ele que o login com Microsoft acha a conta. */
  email?: string | null;
}

export interface UsuarioUpdate {
  username?: string;
  password?: string;
  role_name?: string;
  /** Vazio tira o setor. */
  setor_id?: number | null;
  /** Omitido não mexe; nulo ou vazio apaga (só administrador). */
  email?: string | null;
}

export const ROLES = ['Administrador', 'Gerente', 'Gestor', 'Usuário'] as const;
