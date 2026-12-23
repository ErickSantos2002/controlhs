import { Selector } from './ui';

interface SeletorDaListaProps {
  rotulo: string;
  itens: { id: number; nome: string }[];
  valor: number | undefined;
  aoMudar: (id: number | undefined) => void;
  variante?: 'form' | 'filter';
  /** Texto de quando nada está escolhido. */
  vazio?: string;
  erro?: string;
  desabilitado?: boolean;
}

/** `Selector` do kit para listas da API: guarda o ID como número e tem busca. */
export function SeletorDaLista({
  rotulo,
  itens,
  valor,
  aoMudar,
  variante = 'form',
  vazio = 'Selecione…',
  erro,
  desabilitado,
}: SeletorDaListaProps) {
  // Pode ter sido apagado do cadastro e ainda estar gravado no bem.
  const nome = valor === undefined ? null : (itens.find((i) => i.id === valor)?.nome ?? `#${valor}`);
  return (
    <Selector
      variant={variante}
      searchable
      label={rotulo}
      placeholder={vazio}
      searchPlaceholder="Buscar…"
      options={itens.map((i) => ({ value: String(i.id), label: i.nome }))}
      value={valor === undefined ? null : String(valor)}
      selectedLabel={nome}
      onChange={(v) => aoMudar(v ? Number(v) : undefined)}
      error={erro}
      disabled={desabilitado}
    />
  );
}
