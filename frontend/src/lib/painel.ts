import type { Patrimonio } from '../types/patrimonios.types';
import { emReais, type FiltrosDeBens } from './patrimonios';

/** Contas do Dashboard: grupos dos gráficos e números. Sem React. */

/** Todos os perfis começam vendo a empresa inteira. */
export const FILTROS_DO_PAINEL: FiltrosDeBens = {
  busca: '',
  categoria: 'todos',
  setor: 'todos',
  status: 'todos',
  responsavel: 'todos',
  de: '',
  ate: '',
  especial: 'nenhum',
};

export interface Barra {
  chave: string;
  nome: string;
  valor: number;
}

/** Soma por cadastro, do maior para o menor. Só o que passa de zero vira barra. */
export function agrupar(
  bens: Patrimonio[],
  campo: 'categoria_id' | 'setor_id' | 'responsavel_id',
  medir: (bem: Patrimonio) => number,
  nomes: Map<number, string>,
  limite = Infinity,
): Barra[] {
  const somas = new Map<number | null, number>();
  for (const bem of bens) {
    const id = bem[campo] ?? null;
    somas.set(id, (somas.get(id) ?? 0) + medir(bem));
  }
  return [...somas]
    .filter(([, valor]) => valor > 0)
    .map(([id, valor]) => ({
      chave: String(id),
      nome: id === null ? 'Sem cadastro' : (nomes.get(id) ?? `#${id}`),
      valor,
    }))
    .sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome, 'pt-BR'))
    .slice(0, limite);
}

export function contarPorStatus(bens: Patrimonio[]) {
  const conta = { ativo: 0, manutencao: 0, baixado: 0 };
  for (const { status } of bens) if (status && status in conta) conta[status]++;
  return conta;
}

/** `R$ 1,2 mi` a partir de cem mil; abaixo, o valor inteiro. */
export const reaisCurto = (valor: number) =>
  Math.abs(valor) < 100_000
    ? emReais(valor)
    : valor.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        notation: 'compact',
        maximumFractionDigits: 1,
      });
