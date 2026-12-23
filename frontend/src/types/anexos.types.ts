/** Anexos: arquivos de um bem ou de uma baixa. */

/**
 * Interface principal do Anexo
 * Representa um arquivo anexo completo retornado pela API
 */
export interface Anexo {
  id: number;
  patrimonio_id?: number | null;
  baixa_id?: number | null;
  tipo: string; // Ex: "nota_fiscal", "manual", "foto", "laudo"
  caminho_arquivo: string; // Caminho no servidor
  descricao?: string | null;
  enviado_por?: number; // ID do usuário que fez upload
  criado_em?: string;
  atualizado_em?: string;
}

/** Tipos de anexo, com o nome que aparece na tela. */
export const TIPO_ANEXO_LABELS: Record<string, string> = {
  nota_fiscal: 'Nota fiscal',
  manual: 'Manual',
  foto: 'Foto',
  laudo: 'Laudo técnico',
  contrato: 'Contrato',
  garantia: 'Garantia',
  outros: 'Outros',
};

/** Extensões e tamanho aceitos pela API (`backend/app/api/anexos.py`). */
export const ALLOWED_FILE_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx', 'xls', 'xlsx'];
export const MAX_FILE_SIZE_MB = 10;

export const getFilenameFromPath = (path: string): string => path.split('/').pop() || path;
