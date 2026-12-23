/** Registro do log de auditoria. Só a API grava. */
export interface Log {
  id: number;
  acao: string;
  entidade: string;
  entidade_id: number | null;
  usuario_id: number | null;
  /** "Sistema" quando não há autor. */
  usuario: string | null;
  criado_em: string | null;
  /** O conteúdo muda conforme a ação. */
  detalhes: unknown;
}
