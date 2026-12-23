/** O que as listas têm em comum: filtro e ordem no endereço, datas, busca. Sem React. */

/** Nome de cada cadastro pelo ID. Sem ID, travessão; apagado do cadastro, `#id`. */
export interface Nomes {
  bem(id?: number | null): string;
  /** Vazio quando o bem não tem número de série. */
  serie(id?: number | null): string;
  setor(id?: number | null): string;
  pessoa(id?: number | null): string;
}

/** Números de uma lista de pedidos. "No mês" é o da decisão, não o do pedido. */
export interface Contagem {
  total: number;
  pendentes: number;
  aprovadasNoMes: number;
  rejeitadasNoMes: number;
}

export type Validos<F> = { [C in keyof F]: (valor: string) => boolean };

export const ehId = (v: string) => v === 'todos' || /^[1-9]\d*$/.test(v);
export const ehData = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const camposDe = <F extends object>(filtros: F) => Object.keys(filtros) as (keyof F & string)[];

/** Lê os filtros do endereço. O que falta, não faz sentido ou está travado fica no padrão. */
export function lerDoEndereco<F extends object>(
  endereco: URLSearchParams,
  padrao: F,
  validos: Validos<F>,
  travados: readonly (keyof F)[] = [],
): F {
  const filtros = { ...padrao };
  for (const campo of camposDe(padrao)) {
    const valor = endereco.get(campo);
    if (valor === null || travados.includes(campo) || !validos[campo](valor)) continue;
    Object.assign(filtros, { [campo]: valor });
  }
  return filtros;
}

export const camposDiferentes = <F extends object>(filtros: F, padrao: F) =>
  camposDe(padrao).filter((c) => filtros[c] !== padrao[c]);

/** Escreve no endereço só o que difere do padrão. */
export function escreverNoEndereco<F extends object>(filtros: F, padrao: F): URLSearchParams {
  const endereco = new URLSearchParams();
  for (const campo of camposDiferentes(filtros, padrao)) endereco.set(campo, String(filtros[campo]));
  return endereco;
}

export interface Ordem<C extends string> {
  campo: C;
  direcao: 'asc' | 'desc';
}

/** `nome` ou `-nome` no endereço. */
export function lerOrdem<C extends string>(
  texto: string | null,
  campos: readonly C[],
  padrao: Ordem<C>,
): Ordem<C> {
  const campo = campos.find((c) => c === texto?.replace(/^-/, ''));
  return campo ? { campo, direcao: texto?.startsWith('-') ? 'desc' : 'asc' } : padrao;
}

export const escreverOrdem = ({ campo, direcao }: Ordem<string>) =>
  direcao === 'desc' ? `-${campo}` : campo;

/** O dia (`AAAA-MM-DD`) de um momento, no fuso de quem lê. */
export function diaLocal(momento?: string | null): string {
  const data = new Date(momento ?? '');
  return Number.isNaN(data.getTime()) ? '' : data.toLocaleDateString('sv-SE');
}

export const doMes = (momento: string | null | undefined, hoje: Date) =>
  !!momento && diaLocal(momento).slice(0, 7) === hoje.toLocaleDateString('sv-SE').slice(0, 7);
