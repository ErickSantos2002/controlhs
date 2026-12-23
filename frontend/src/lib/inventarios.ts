import type { Inventario, StatusInventario, TipoInventario } from '../types/inventarios.types';
import type { Patrimonio } from '../types/patrimonios.types';
import { diaLocal, ehData, ehId, normalizar, type Ordem, type Validos } from './filtros';

/** Regras da lista de inventários: filtro, ordem e números. Sem React. */

export interface FiltrosDeInventario {
  busca: string;
  status: string;
  tipo: string;
  responsavel: string;
  /** Período do início, `AAAA-MM-DD`, com as duas pontas. */
  de: string;
  ate: string;
}

/** Igual para todos: qualquer perfil vê todas as sessões. */
export const FILTROS_PADRAO_I: FiltrosDeInventario = {
  busca: '',
  status: 'todos',
  tipo: 'todos',
  responsavel: 'todos',
  de: '',
  ate: '',
};

export const TIPOS_DE_INVENTARIO: Record<TipoInventario, string> = {
  geral: 'Geral',
  por_setor: 'Por setor',
  por_categoria: 'Por categoria',
};

const STATUS: readonly string[] = ['em_andamento', 'concluido', 'cancelado'];

export const VALIDOS_I: Validos<FiltrosDeInventario> = {
  busca: () => true,
  status: (v) => v === 'todos' || STATUS.includes(v),
  tipo: (v) => v === 'todos' || Object.keys(TIPOS_DE_INVENTARIO).includes(v),
  responsavel: ehId,
  de: ehData,
  ate: ehData,
};

export function recortarInventarios(
  lista: Inventario[],
  { busca, status, tipo, responsavel, de, ate }: FiltrosDeInventario,
): Inventario[] {
  const texto = normalizar(busca.trim());
  const bate = (filtro: string, valor?: string | number | null) =>
    filtro === 'todos' || String(valor) === filtro;
  return lista.filter((i) => {
    const dia = diaLocal(i.data_inicio);
    return (
      (!texto || [i.titulo, i.descricao].some((v) => !!v && normalizar(v).includes(texto))) &&
      bate(status, i.status) &&
      bate(tipo, i.tipo) &&
      bate(responsavel, i.responsavel_id) &&
      (!de || dia >= de) &&
      (!ate || dia <= ate)
    );
  });
}

export const CAMPOS_I = ['inicio'] as const;
export type CampoI = (typeof CAMPOS_I)[number];

export function ordenarInventarios(lista: Inventario[], { direcao }: Ordem<CampoI>): Inventario[] {
  const sentido = direcao === 'asc' ? 1 : -1;
  const inicio = (i: Inventario) => Date.parse(i.data_inicio);
  return [...lista].sort((a, b) => sentido * (inicio(a) - inicio(b)) || b.id - a.id);
}

export function contarInventarios(lista: Inventario[]) {
  const com = (status: StatusInventario) => lista.filter((i) => i.status === status).length;
  return {
    total: lista.length,
    emAndamento: com('em_andamento'),
    concluidos: com('concluido'),
    cancelados: com('cancelado'),
  };
}

type Nome = (id?: number | null) => string;

/** O tipo com o setor ou a categoria, que a API esvazia quando o cadastro é excluído. */
export function escopoDe(inv: Inventario, nomes: { setor: Nome; categoria: Nome }): string {
  const tipo = TIPOS_DE_INVENTARIO[inv.tipo] ?? inv.tipo;
  if (inv.tipo === 'por_setor')
    return inv.filtro_setor_id
      ? `${tipo}: ${nomes.setor(inv.filtro_setor_id)}`
      : `${tipo} (setor excluído)`;
  if (inv.tipo === 'por_categoria')
    return inv.filtro_categoria_id
      ? `${tipo}: ${nomes.categoria(inv.filtro_categoria_id)}`
      : `${tipo} (categoria excluída)`;
  return tipo;
}

/** Os bens que a API inclui ao criar a sessão. Ela não deixa os baixados de fora. */
export function bensDoEscopo(bens: Patrimonio[], tipo: TipoInventario, alvo?: number) {
  const dentro = bens.filter(
    (b) =>
      tipo === 'geral' ||
      (alvo !== undefined && (tipo === 'por_setor' ? b.setor_id : b.categoria_id) === alvo),
  );
  return { total: dentro.length, baixados: dentro.filter((b) => b.status === 'baixado').length };
}
