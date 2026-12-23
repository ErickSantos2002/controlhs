import type { Categoria, Setor, Usuario } from '../types/cadastros.types';
import type { Inventario } from '../types/inventarios.types';
import type { Patrimonio } from '../types/patrimonios.types';
import type { Transferencia } from '../types/transferencias.types';
import { normalizar, type Ordem } from './filtros';
import { plural } from './utils';

/** Regras das listas de Cadastros. Sem React. */

type Linha = Categoria | Setor | Usuario;

export const nomeDo = (x: Linha) => ('username' in x ? x.username : x.nome);
export const criacaoDo = (x: Linha) => ('username' in x ? x.created_at : x.criado_em);
export const perfilDo = (u: Usuario) => u.role?.name ?? 'Usuário';

const contem = (busca: string, campos: (string | null | undefined)[]) => {
  const texto = normalizar(busca.trim());
  return !texto || campos.some((v) => !!v && normalizar(v).includes(texto));
};

export const recortarCadastros = <T extends Categoria | Setor>(lista: T[], busca: string): T[] =>
  lista.filter((x) => contem(busca, [x.nome, x.descricao]));

export const recortarUsuarios = (lista: Usuario[], busca: string): Usuario[] =>
  lista.filter((u) => contem(busca, [u.username, perfilDo(u)]));

export const CAMPOS_C = ['id', 'nome', 'criado'] as const;
export type CampoC = (typeof CAMPOS_C)[number];

/** Quem não tem data de criação fica no fim, nos dois sentidos. */
export function ordenarCadastros<T extends Linha>(lista: T[], { campo, direcao }: Ordem<CampoC>): T[] {
  const sentido = direcao === 'asc' ? 1 : -1;
  const comparar = (a: T, b: T) => {
    if (campo === 'nome') return sentido * nomeDo(a).localeCompare(nomeDo(b), 'pt-BR');
    if (campo === 'id') return sentido * (a.id - b.id);
    const [da, db] = [a, b].map((x) => Date.parse(criacaoDo(x) ?? ''));
    if (Number.isNaN(da) || Number.isNaN(db)) return Number(Number.isNaN(da)) - Number(Number.isNaN(db));
    return sentido * (da - db);
  };
  return [...lista].sort((a, b) => comparar(a, b) || a.id - b.id);
}

function frase(partes: [number, string, string][], alvo: string): string | null {
  const usadas = partes.filter(([n]) => n > 0);
  if (usadas.length === 0) return null;
  const total = usadas.reduce((soma, [n]) => soma + n, 0);
  const textos = usadas.map(([n, um, varios]) => `${n} ${plural(n, um, varios)}`);
  const ultimo = textos.pop();
  const sujeito = textos.length ? `${textos.join(', ')} e ${ultimo}` : ultimo;
  return `${sujeito} ${plural(total, 'usa', 'usam')} ${alvo}.`;
}

/** O que impede excluir o setor, em frase; nulo quando nada o usa. */
export function usoDoSetor(
  id: number,
  {
    patrimonios,
    usuarios,
    transferencias,
    inventarios,
  }: {
    patrimonios: Patrimonio[];
    usuarios: Usuario[];
    transferencias: Transferencia[];
    inventarios: Inventario[];
  },
): string | null {
  return frase(
    [
      [patrimonios.filter((p) => p.setor_id === id).length, 'bem', 'bens'],
      [usuarios.filter((u) => u.setor_id === id).length, 'pessoa', 'pessoas'],
      [
        transferencias.filter((t) => t.setor_origem_id === id || t.setor_destino_id === id).length,
        'transferência',
        'transferências',
      ],
      [inventarios.filter((i) => i.filtro_setor_id === id).length, 'inventário', 'inventários'],
    ],
    'este setor',
  );
}

export const usoDaCategoria = (
  id: number,
  patrimonios: Patrimonio[],
  inventarios: Inventario[],
): string | null =>
  frase(
    [
      [patrimonios.filter((p) => p.categoria_id === id).length, 'bem', 'bens'],
      [inventarios.filter((i) => i.filtro_categoria_id === id).length, 'inventário', 'inventários'],
    ],
    'esta categoria',
  );

export function nomeRepetido(nome: string, lista: Linha[], ignorar?: number): boolean {
  const igual = (v: string) => v.trim().toLowerCase();
  return lista.some((x) => x.id !== ignorar && igual(nomeDo(x)) === igual(nome));
}

export type Aba = 'categorias' | 'setores' | 'usuarios';

/** Os textos de cada aba: o gênero muda, então nenhum é montado por pedaços. */
export const TEXTOS: Record<
  Aba,
  Record<
    | 'nome'
    | 'busca'
    | 'novo'
    | 'criar'
    | 'editar'
    | 'excluir'
    | 'detalhe'
    | 'criado'
    | 'atualizado'
    | 'excluido'
    | 'repetido'
    | 'vazio'
    | 'semResultado',
    string
  > & { total: [string, string] }
> = {
  categorias: {
    nome: 'Categorias',
    busca: 'Buscar por nome ou descrição',
    novo: 'Nova categoria',
    criar: 'Criar categoria',
    editar: 'Editar categoria',
    excluir: 'Excluir categoria',
    detalhe: 'Categoria',
    criado: 'Categoria criada.',
    atualizado: 'Categoria atualizada.',
    excluido: 'Categoria excluída.',
    repetido: 'Já existe uma categoria com esse nome',
    vazio: 'Nenhuma categoria cadastrada.',
    semResultado: 'Nenhuma categoria para mostrar com essa busca.',
    total: ['categoria', 'categorias'],
  },
  setores: {
    nome: 'Setores',
    busca: 'Buscar por nome ou descrição',
    novo: 'Novo setor',
    criar: 'Criar setor',
    editar: 'Editar setor',
    excluir: 'Excluir setor',
    detalhe: 'Setor',
    criado: 'Setor criado.',
    atualizado: 'Setor atualizado.',
    excluido: 'Setor excluído.',
    repetido: 'Já existe um setor com esse nome',
    vazio: 'Nenhum setor cadastrado.',
    semResultado: 'Nenhum setor para mostrar com essa busca.',
    total: ['setor', 'setores'],
  },
  usuarios: {
    nome: 'Usuários',
    busca: 'Buscar por nome ou perfil',
    novo: 'Novo usuário',
    criar: 'Criar usuário',
    editar: 'Editar usuário',
    excluir: '',
    detalhe: 'Usuário',
    criado: 'Usuário criado.',
    atualizado: 'Usuário atualizado.',
    excluido: '',
    repetido: 'Este nome de usuário já está em uso',
    vazio: 'Nenhum usuário cadastrado.',
    semResultado: 'Nenhum usuário para mostrar com essa busca.',
    total: ['usuário', 'usuários'],
  },
};
