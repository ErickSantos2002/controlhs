/**
 * Nomes do log em português. O que não está aqui aparece como foi gravado.
 *
 * A busca é feita na API, que tem a outra cópia destes nomes em
 * `backend/app/utils/nomes_do_log.py`: mudou uma, muda a outra.
 */
const ACOES = new Map([
  ['alteracao_de_email', 'Alteração de e-mail'],
  // Gravadas por este front até dezembro de 2026.
  ['criar_baixa', 'Solicitação de Baixa'],
  ['aprovar_baixa', 'Aprovação de Baixa'],
  ['rejeitar_baixa', 'Rejeição de Baixa'],
  ['criar_transferencia', 'Solicitação de Transferência'],
  ['excluir_transferencia', 'Exclusão de Transferência'],
]);
const ENTIDADES = new Map([
  ['anexos', 'Anexo'],
  ['baixa', 'Baixa'],
  ['baixas', 'Baixa'],
  ['categorias', 'Categoria'],
  ['inventarios', 'Inventário'],
  ['itens_inventario', 'Item de inventário'],
  ['patrimonios', 'Patrimônio'],
  ['setores', 'Setor'],
  ['transferencia', 'Transferência'],
  ['transferencias', 'Transferência'],
  ['users', 'Usuário'],
]);

export const nomeDaAcao = (acao: string) => ACOES.get(acao) ?? acao;
export const nomeDaEntidade = (entidade: string) => ENTIDADES.get(entidade) ?? entidade;
