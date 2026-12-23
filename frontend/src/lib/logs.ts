import { normalizar } from './filtros';

/** Nomes do log em português. O que não está aqui aparece como foi gravado. */
const ACOES = new Map([['alteracao_de_email', 'Alteração de e-mail']]);
const ENTIDADES = new Map([
  ['anexos', 'Anexo'],
  ['baixas', 'Baixa'],
  ['categorias', 'Categoria'],
  ['inventarios', 'Inventário'],
  ['itens_inventario', 'Item de inventário'],
  ['patrimonios', 'Patrimônio'],
  ['setores', 'Setor'],
  ['transferencias', 'Transferência'],
  ['users', 'Usuário'],
]);

export const nomeDaAcao = (acao: string) => ACOES.get(acao) ?? acao;
export const nomeDaEntidade = (entidade: string) => ENTIDADES.get(entidade) ?? entidade;

/**
 * A API busca no texto gravado. Só se troca o nome que não está nele: "Usuário"
 * é `users`, mas "Baixa" já aparece nas ações.
 */
const GRAVADOS = new Map(
  ['alteracao_de_email', 'itens_inventario', 'users'].map((gravado) => [
    normalizar(ACOES.get(gravado) ?? nomeDaEntidade(gravado)),
    gravado,
  ]),
);
export function termoDaBusca(texto: string): string {
  const limpo = texto.trim();
  return GRAVADOS.get(normalizar(limpo)) ?? limpo;
}
