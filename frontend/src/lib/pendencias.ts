import type { Baixa } from '../types/baixas.types';
import type { Transferencia } from '../types/transferencias.types';
import { FILTROS_PADRAO_B, recortarBaixas } from './baixas';
import type { Nomes } from './filtros';
import type { Pessoa } from './patrimonios';
import { recortarTransferencias } from './transferencias';

/** O que espera a pessoa no Dashboard, pelas regras de quem decide o quê. */
export interface Pendencia {
  chave: 'aprovar' | 'efetivar' | 'suas' | 'baixas';
  quantidade: number;
  texto: string;
  /** A lista já filtrada. */
  para: string;
}

/**
 * A quantidade sai do mesmo filtro que vai no endereço, e o endereço leva
 * status, setor e responsável sempre escritos, porque o padrão da lista muda
 * com o perfil. Assim a linha e a lista não têm como divergir.
 */
export function pendenciasDe(
  transferencias: Transferencia[],
  baixas: Baixa[],
  { id, role, setorId }: Pessoa,
  nomes: Nomes,
): Pendencia[] {
  const perfil = role.toLowerCase();
  const linhas: Pendencia[] = [];
  const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  const transferencia = (
    chave: Pendencia['chave'],
    recorte: { status: string; setor?: string; responsavel?: string },
    um: string,
    varios: string,
  ) => {
    const filtros = { setor: 'todos', responsavel: 'todos', ...recorte };
    const quantidade = recortarTransferencias(
      transferencias,
      { busca: '', patrimonio: 'todos', de: '', ate: '', ...filtros },
      nomes,
    ).length;
    linhas.push({
      chave,
      quantidade,
      texto: contar(quantidade, um, varios),
      para: `/transferencias?${new URLSearchParams(filtros)}`,
    });
  };

  if (perfil === 'administrador' || perfil === 'gestor') {
    // Gestor sem setor não aprova nada: a API recusaria.
    if (perfil === 'administrador' || setorId)
      transferencia(
        'aprovar',
        { status: 'pendente', setor: perfil === 'gestor' ? setorId : 'todos' },
        'transferência aguardando aprovação',
        'transferências aguardando aprovação',
      );
    transferencia(
      'efetivar',
      { status: 'aprovada' },
      'transferência aguardando efetivação',
      'transferências aguardando efetivação',
    );
  } else {
    transferencia(
      'suas',
      { status: 'pendente', responsavel: String(id) },
      'transferência sua aguardando aprovação',
      'transferências suas aguardando aprovação',
    );
  }

  if (perfil === 'administrador') {
    const filtros = { ...FILTROS_PADRAO_B, status: 'pendente' };
    const quantidade = recortarBaixas(baixas, filtros, nomes).length;
    linhas.push({
      chave: 'baixas',
      quantidade,
      texto: contar(quantidade, 'baixa aguardando aprovação', 'baixas aguardando aprovação'),
      para: '/baixas?status=pendente',
    });
  }
  return linhas.filter((l) => l.quantidade > 0);
}
