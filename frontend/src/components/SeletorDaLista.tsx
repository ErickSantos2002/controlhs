import { SelectMenu } from './ui';

interface SeletorDaListaProps {
  rotulo: string;
  itens: { id: number; nome: string }[];
  valor: number | undefined;
  aoMudar: (id: number | undefined) => void;
  /** Em `filter` o rótulo não aparece: só o leitor de tela o anuncia. */
  variante?: 'form' | 'filter';
  /** Texto de quando nada está escolhido. */
  vazio?: string;
  erro?: string;
  desabilitado?: boolean;
}

/**
 * `SelectMenu` do kit para listas da API: guarda o ID como número. Com a lista
 * aberta, digitar vai ao nome. O `Selector` com busca não serve aqui: o Enter
 * depois de digitar limpa a escolha, e o foco se perde ao escolher.
 */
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
  const opcoes = itens.map((i) => ({ value: String(i.id), label: i.nome }));
  // Pode ter sido apagado do cadastro e ainda estar gravado no bem.
  if (valor !== undefined && !itens.some((i) => i.id === valor))
    opcoes.push({ value: String(valor), label: `#${valor}` });

  return (
    <SelectMenu
      {...(variante === 'filter' ? { 'aria-label': rotulo } : { label: rotulo })}
      placeholder={vazio}
      options={opcoes}
      value={valor === undefined ? '' : String(valor)}
      onChange={(v) => aoMudar(v ? Number(v) : undefined)}
      error={erro}
      disabled={desabilitado}
    />
  );
}
