import { useMemo } from 'react';
import { usePatrimonios } from '../context/PatrimoniosContext';
import type { Nomes } from '../lib/filtros';

/** Nomes de bens, setores, categorias e pessoas, pelos cadastros compartilhados. */
export function useNomes(): Nomes & { categoria: Nomes['setor'] } {
  const { patrimonios, setores, categorias, usuarios } = usePatrimonios();
  return useMemo(() => {
    const achar = (mapa: Map<number, string>) => (id?: number | null) =>
      id ? (mapa.get(id) ?? `#${id}`) : '—';
    const series = new Map(patrimonios.map((p) => [p.id, p.numero_serie ?? '']));
    return {
      bem: achar(new Map(patrimonios.map((p) => [p.id, p.nome]))),
      serie: (id) => series.get(id ?? 0) ?? '',
      setor: achar(new Map(setores.map((s) => [s.id, s.nome]))),
      categoria: achar(new Map(categorias.map((c) => [c.id, c.nome]))),
      pessoa: achar(new Map(usuarios.map((u) => [u.id, u.username]))),
    };
  }, [patrimonios, setores, categorias, usuarios]);
}
