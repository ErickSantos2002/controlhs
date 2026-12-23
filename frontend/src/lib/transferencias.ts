import {
  calcularStatusTransferencia,
  type Transferencia,
  type TransferenciaStatus,
} from '../types/transferencias.types';
import { lerIdDoBem } from './conferencia';
import {
  diaLocal,
  doMes,
  ehData,
  ehId,
  normalizar,
  type Contagem,
  type Nomes,
  type Ordem,
  type Validos,
} from './filtros';
import { cuidaDeTodos, type Pessoa } from './patrimonios';

/** Regras da lista de transferências: filtro, ordem, números e Excel. Sem React. */

/** Setor e responsável valem para a origem ou o destino. */
export interface FiltrosDeTransferencia {
  busca: string;
  status: string;
  setor: string;
  responsavel: string;
  patrimonio: string;
  de: string;
  ate: string;
}

const ROTULOS: Record<TransferenciaStatus, string> = {
  pendente: 'Pendente',
  aprovada: 'Aprovada',
  concluida: 'Concluída',
  rejeitada: 'Rejeitada',
};

export function filtrosPadraoT({ id, role, setorId }: Pessoa): FiltrosDeTransferencia {
  return {
    busca: '',
    status: 'todos',
    setor: role.toLowerCase() === 'gestor' && setorId ? setorId : 'todos',
    responsavel: cuidaDeTodos(role) ? 'todos' : String(id),
    patrimonio: 'todos',
    de: '',
    ate: '',
  };
}

export const VALIDOS_T: Validos<FiltrosDeTransferencia> = {
  busca: () => true,
  status: (v) => v === 'todos' || v in ROTULOS,
  setor: ehId,
  responsavel: ehId,
  patrimonio: ehId,
  de: ehData,
  ate: ehData,
};

/**
 * `Oficina → Escritório`, ou `Oficina (não muda)`. Destino vazio tanto pode ser "não
 * mudou" quanto cadastro excluído depois (a API apaga o ID), então não se afirma.
 */
export function deParaTexto(
  origem: number | null | undefined,
  destino: number | null | undefined,
  nome: (id?: number | null) => string,
): string {
  if (!destino) return `${nome(origem)} (sem mudança registrada)`;
  return destino === origem ? `${nome(origem)} (não muda)` : `${nome(origem)} → ${nome(destino)}`;
}

export function recortarTransferencias(
  lista: Transferencia[],
  filtros: FiltrosDeTransferencia,
  nomes: Nomes,
): Transferencia[] {
  const texto = normalizar(filtros.busca.trim());
  const idBuscado = lerIdDoBem(filtros.busca);
  const contem = (valor?: string | null) => !!valor && normalizar(valor).includes(texto);
  const bate = (filtro: string, ...valores: (number | string | null | undefined)[]) =>
    filtro === 'todos' || valores.some((v) => String(v) === filtro);

  return lista.filter((t) => {
    const dia = diaLocal(t.data_transferencia);
    return (
      (!texto ||
        t.patrimonio_id === idBuscado ||
        [
          nomes.bem(t.patrimonio_id),
          nomes.serie(t.patrimonio_id),
          nomes.setor(t.setor_origem_id),
          nomes.setor(t.setor_destino_id),
          t.motivo,
        ].some(contem)) &&
      bate(filtros.status, calcularStatusTransferencia(t)) &&
      bate(filtros.setor, t.setor_origem_id, t.setor_destino_id) &&
      bate(filtros.responsavel, t.responsavel_origem_id, t.responsavel_destino_id) &&
      bate(filtros.patrimonio, t.patrimonio_id) &&
      (!filtros.de || (!!dia && dia >= filtros.de)) &&
      (!filtros.ate || (!!dia && dia <= filtros.ate))
    );
  });
}

export const CAMPOS_T = ['id', 'patrimonio', 'data', 'status'] as const;
export type CampoT = (typeof CAMPOS_T)[number];

export function ordenarTransferencias(
  lista: Transferencia[],
  { campo, direcao }: Ordem<CampoT>,
  nomes: Nomes,
): Transferencia[] {
  const chave = (t: Transferencia) =>
    campo === 'patrimonio'
      ? nomes.bem(t.patrimonio_id)
      : campo === 'status'
        ? ROTULOS[calcularStatusTransferencia(t)]
        : (t.data_transferencia ?? '');
  const sinal = direcao === 'asc' ? 1 : -1;
  return [...lista].sort(
    (a, b) =>
      sinal * (campo === 'id' ? a.id - b.id : chave(a).localeCompare(chave(b), 'pt-BR')) ||
      a.id - b.id,
  );
}

export function contarTransferencias(lista: Transferencia[], hoje = new Date()): Contagem {
  const conta = (status: TransferenciaStatus[], noMes = false) =>
    lista.filter(
      (t) =>
        status.includes(calcularStatusTransferencia(t)) && (!noMes || doMes(t.data_aprovacao, hoje)),
    ).length;
  return {
    total: lista.length,
    pendentes: conta(['pendente']),
    aprovadasNoMes: conta(['aprovada', 'concluida'], true),
    // Na rejeição a API grava a data da decisão no mesmo campo.
    rejeitadasNoMes: conta(['rejeitada'], true),
  };
}

export function linhasDoExcelT(lista: Transferencia[], nomes: Nomes) {
  const setor = (id?: number | null) => (id ? nomes.setor(id) : 'N/A');
  const pessoa = (id?: number | null) => (id ? nomes.pessoa(id) : 'N/A');
  const dia = (momento?: string | null) =>
    momento ? new Date(momento).toLocaleDateString('pt-BR') : 'N/A';
  return lista.map((t) => ({
    ID: t.id,
    Patrimônio: nomes.bem(t.patrimonio_id),
    'Setor Origem': setor(t.setor_origem_id),
    'Setor Destino': setor(t.setor_destino_id),
    'Responsável Origem': pessoa(t.responsavel_origem_id),
    'Responsável Destino': pessoa(t.responsavel_destino_id),
    Solicitante: pessoa(t.solicitante_id),
    'Data Solicitação': dia(t.data_transferencia),
    Status: ROTULOS[calcularStatusTransferencia(t)],
    Aprovador: t.aprovado_por ? nomes.pessoa(t.aprovado_por) : '-',
    'Data Aprovação': dia(t.data_aprovacao),
    'Data Efetivação': dia(t.data_efetivacao),
    Motivo: t.motivo || 'N/A',
    'Motivo Rejeição': t.motivo_rejeicao || '-',
    Observações: t.observacoes || '-',
  }));
}
