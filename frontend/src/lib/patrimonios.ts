import type { Patrimonio } from '../types/patrimonios.types';
import { lerIdDoBem } from './conferencia';

/** Regras da lista de patrimônios: filtro, ordem e totais. Sem React. */

export const ESPECIAIS = ['nenhum', 'antigos', 'depreciados', 'em_alta'] as const;
export type FiltroEspecial = (typeof ESPECIAIS)[number];

/** Sem recorte: `'todos'` nas escolhas, vazio nos textos e datas. */
export interface FiltrosDeBens {
  busca: string;
  categoria: string;
  setor: string;
  status: string;
  responsavel: string;
  de: string;
  ate: string;
  especial: FiltroEspecial;
}

export interface Pessoa {
  id: number;
  role: string;
  setorId: string;
}

/** Quem cuida de bens dos outros. O usuário comum só recorta pelos seus. */
export const cuidaDeTodos = (role?: string) =>
  ['administrador', 'gerente', 'gestor'].includes(role?.toLowerCase() ?? '');

export function filtrosPadrao({ id, role, setorId }: Pessoa): FiltrosDeBens {
  return {
    busca: '',
    categoria: 'todos',
    setor: role.toLowerCase() === 'gestor' && setorId ? setorId : 'todos',
    status: 'todos',
    responsavel: cuidaDeTodos(role) ? 'todos' : String(id),
    de: '',
    ate: '',
    especial: 'nenhum',
  };
}

const ehId = (v: string) => v === 'todos' || /^[1-9]\d*$/.test(v);
const ehData = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

const VALIDOS: { [C in keyof FiltrosDeBens]: (valor: string) => boolean } = {
  busca: () => true,
  categoria: ehId,
  setor: ehId,
  status: (v) => ['todos', 'ativo', 'manutencao', 'baixado'].includes(v),
  responsavel: ehId,
  de: ehData,
  ate: ehData,
  especial: (v) => (ESPECIAIS as readonly string[]).includes(v),
};
const CAMPOS = Object.keys(VALIDOS) as (keyof FiltrosDeBens)[];

/** Lê os filtros do endereço. O que falta ou não faz sentido fica no padrão. */
export function lerFiltros(endereco: URLSearchParams, pessoa: Pessoa): FiltrosDeBens {
  const filtros = filtrosPadrao(pessoa);
  for (const campo of CAMPOS) {
    const valor = endereco.get(campo);
    if (valor === null || !VALIDOS[campo](valor)) continue;
    if (campo === 'responsavel' && !cuidaDeTodos(pessoa.role)) continue;
    Object.assign(filtros, { [campo]: valor });
  }
  return filtros;
}

/** Escreve no endereço só o que difere do padrão do perfil. */
export function escreverFiltros(filtros: FiltrosDeBens, pessoa: Pessoa): URLSearchParams {
  const padrao = filtrosPadrao(pessoa);
  const endereco = new URLSearchParams();
  for (const campo of CAMPOS)
    if (filtros[campo] !== padrao[campo]) endereco.set(campo, filtros[campo]);
  return endereco;
}

const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const isoLocal = (d: Date) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

/** Bem sem data ou sem valor não entra em nenhum destes: não dá para dizer. */
function passaNoEspecial(bem: Patrimonio, especial: FiltroEspecial, hoje: Date): boolean {
  if (especial === 'nenhum') return true;
  if (especial === 'antigos') {
    const limite = new Date(hoje.getFullYear() - 5, hoje.getMonth(), hoje.getDate());
    return !!bem.data_aquisicao && bem.data_aquisicao <= isoLocal(limite);
  }
  const { valor_atual: atual, valor_aquisicao: aquisicao } = bem;
  if (atual == null || aquisicao == null) return false;
  return especial === 'depreciados' ? atual <= aquisicao * 0.1 : atual >= aquisicao * 0.7;
}

export function recortarBens(
  bens: Patrimonio[],
  filtros: FiltrosDeBens,
  hoje = new Date(),
): Patrimonio[] {
  const texto = normalizar(filtros.busca.trim());
  const idBuscado = lerIdDoBem(filtros.busca);
  const contem = (valor?: string | null) => !!valor && normalizar(valor).includes(texto);
  const bate = (filtro: string, valor?: number | string | null) =>
    filtro === 'todos' || String(valor) === filtro;

  return bens.filter(
    (b) =>
      (!texto ||
        b.id === idBuscado ||
        contem(b.nome) ||
        contem(b.descricao) ||
        contem(b.numero_serie)) &&
      bate(filtros.categoria, b.categoria_id) &&
      bate(filtros.setor, b.setor_id) &&
      bate(filtros.status, b.status) &&
      bate(filtros.responsavel, b.responsavel_id) &&
      (!filtros.de || (!!b.data_aquisicao && b.data_aquisicao >= filtros.de)) &&
      (!filtros.ate || (!!b.data_aquisicao && b.data_aquisicao <= filtros.ate)) &&
      passaNoEspecial(b, filtros.especial, hoje),
  );
}

export const CAMPOS_DE_ORDEM = ['id', 'nome', 'data_aquisicao', 'valor_atual'] as const;
export type CampoDeOrdem = (typeof CAMPOS_DE_ORDEM)[number];
export type Direcao = 'asc' | 'desc';

export function ordenarBens(
  bens: Patrimonio[],
  campo: CampoDeOrdem,
  direcao: Direcao,
): Patrimonio[] {
  const comparar = (a: Patrimonio, b: Patrimonio) => {
    if (campo === 'nome') return a.nome.localeCompare(b.nome, 'pt-BR');
    if (campo === 'data_aquisicao')
      return (a.data_aquisicao ?? '').localeCompare(b.data_aquisicao ?? '');
    return (a[campo] ?? 0) - (b[campo] ?? 0);
  };
  const sinal = direcao === 'asc' ? 1 : -1;
  return [...bens].sort((a, b) => sinal * comparar(a, b) || a.id - b.id);
}

export const depreciacaoDe = (bem: Patrimonio) => (bem.valor_aquisicao ?? 0) - (bem.valor_atual ?? 0);

export function totalizar(bens: Patrimonio[]) {
  return {
    total: bens.length,
    valor: bens.reduce((soma, b) => soma + (b.valor_atual ?? 0), 0),
    depreciacao: bens.reduce((soma, b) => soma + depreciacaoDe(b), 0),
  };
}

export const emReais = (valor?: number | null) =>
  (valor ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
