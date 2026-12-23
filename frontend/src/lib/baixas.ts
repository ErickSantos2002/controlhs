import {
  calcularStatusBaixa,
  TIPO_BAIXA_LABELS,
  type Baixa,
  type BaixaStatus,
} from '../types/baixas.types';
import { lerIdDoBem } from './conferencia';
import { doMes, ehId, normalizar, type Contagem, type Nomes, type Ordem, type Validos } from './filtros';

/** Regras da lista de baixas: filtro, ordem, números e Excel. Sem React. */

export interface FiltrosDeBaixa {
  busca: string;
  status: string;
  tipo: string;
  patrimonio: string;
}

const ROTULOS: Record<BaixaStatus, string> = {
  pendente: 'Pendente',
  aprovada: 'Aprovada',
  rejeitada: 'Rejeitada',
};

/** Igual para todos: a API não guarda quem pediu a baixa. */
export const FILTROS_PADRAO_B: FiltrosDeBaixa = {
  busca: '',
  status: 'todos',
  tipo: 'todos',
  patrimonio: 'todos',
};

export const VALIDOS_B: Validos<FiltrosDeBaixa> = {
  busca: () => true,
  status: (v) => v === 'todos' || v in ROTULOS,
  tipo: (v) => v === 'todos' || v in TIPO_BAIXA_LABELS,
  patrimonio: ehId,
};

export const rotuloDoTipo = (tipo: string) =>
  (TIPO_BAIXA_LABELS as Record<string, string>)[tipo] ?? tipo;

export function recortarBaixas(lista: Baixa[], filtros: FiltrosDeBaixa, nomes: Nomes): Baixa[] {
  const texto = normalizar(filtros.busca.trim());
  const idBuscado = lerIdDoBem(filtros.busca);
  const contem = (valor?: string | null) => !!valor && normalizar(valor).includes(texto);
  const bate = (filtro: string, valor: number | string) =>
    filtro === 'todos' || String(valor) === filtro;

  return lista.filter(
    (b) =>
      (!texto ||
        b.patrimonio_id === idBuscado ||
        [nomes.bem(b.patrimonio_id), nomes.serie(b.patrimonio_id), b.motivo].some(contem)) &&
      bate(filtros.status, calcularStatusBaixa(b)) &&
      bate(filtros.tipo, b.tipo) &&
      bate(filtros.patrimonio, b.patrimonio_id),
  );
}

export const CAMPOS_B = ['id'] as const;
export type CampoB = (typeof CAMPOS_B)[number];

export const ordenarBaixas = (lista: Baixa[], { direcao }: Ordem<CampoB>): Baixa[] =>
  [...lista].sort((a, b) => (direcao === 'asc' ? a.id - b.id : b.id - a.id));

export function contarBaixas(lista: Baixa[], hoje = new Date()): Contagem {
  const com = (status: BaixaStatus) => lista.filter((b) => calcularStatusBaixa(b) === status);
  return {
    total: lista.length,
    pendentes: com('pendente').length,
    aprovadasNoMes: com('aprovada').filter((b) => doMes(b.data_aprovacao, hoje)).length,
    rejeitadasNoMes: com('rejeitada').filter((b) => doMes(b.data_rejeicao, hoje)).length,
  };
}

/** Quem aprovou ou rejeitou. */
export const quemDecidiu = (b: Baixa) => b.aprovado_por ?? b.rejeitado_por;

export function linhasDoExcelB(lista: Baixa[], nomes: Nomes) {
  return lista.map((b) => {
    const quem = quemDecidiu(b);
    return {
      ID: b.id,
      Patrimônio: nomes.bem(b.patrimonio_id),
      'Tipo de Baixa': rotuloDoTipo(b.tipo),
      Motivo: b.motivo || 'N/A',
      Status: ROTULOS[calcularStatusBaixa(b)],
      Responsável: quem ? nomes.pessoa(quem) : '-',
    };
  });
}
