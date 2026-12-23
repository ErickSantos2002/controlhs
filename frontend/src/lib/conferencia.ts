import type { InventarioStats, ItemInventario, SituacaoItem } from '../types/inventarios.types';

/**
 * Lê o ID de um bem digitado ou vindo do leitor. A etiqueta imprime `0123` (a
 * API de patrimônios devolve o ID com quatro dígitos), mas o item do inventário
 * traz o número `123`: os dois têm de achar o mesmo bem.
 */
export function lerIdDoBem(texto: string): number | null {
  const digitos = /^#?(\d+)$/.exec(texto.trim())?.[1];
  return Number(digitos) || null;
}

/** O ID como é impresso na etiqueta: `0123`. */
export const codigoDoBem = (id: number) => String(id).padStart(4, '0');

/** O ID como aparece na tela: `#0123`. */
export const mostrarIdDoBem = (id: number) => `#${codigoDoBem(id)}`;

export interface Recorte {
  busca: string;
  situacao: SituacaoItem | 'todos';
  /** Etiqueta lida (`patrimonio_id`): só ela aparece, mesmo fora do filtro. */
  bemLido: number | null;
  /** Itens (`id`) recém-marcados, que o filtro de situação não esconde. */
  fixados: ReadonlySet<number>;
}

const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Os itens a mostrar, sempre pela ordem do ID do bem. */
export function recortarItens(itens: ItemInventario[], recorte: Recorte): ItemInventario[] {
  const { busca, situacao, bemLido, fixados } = recorte;
  if (bemLido !== null) return itens.filter((i) => i.patrimonio_id === bemLido);

  const texto = normalizar(busca.trim());
  const id = lerIdDoBem(busca);
  const contem = (valor?: string | null) => !!valor && normalizar(valor).includes(texto);

  return itens
    .filter(
      (i) =>
        (situacao === 'todos' || i.situacao === situacao || fixados.has(i.id)) &&
        (!texto ||
          i.patrimonio_id === id ||
          contem(i.patrimonio?.nome) ||
          contem(i.patrimonio?.numero_serie)),
    )
    .sort(
      (a, b) =>
        Number(b.patrimonio_id === id) - Number(a.patrimonio_id === id) ||
        a.patrimonio_id - b.patrimonio_id,
    );
}

export function contarItens(itens: ItemInventario[]): InventarioStats {
  const conta = (s: SituacaoItem) => itens.filter((i) => i.situacao === s).length;
  return {
    total_itens: itens.length,
    encontrados: conta('encontrado'),
    nao_encontrados: conta('nao_encontrado'),
    divergencias: conta('divergencia'),
    conferidos: conta('conferido'),
    pendentes: conta('pendente'),
  };
}
