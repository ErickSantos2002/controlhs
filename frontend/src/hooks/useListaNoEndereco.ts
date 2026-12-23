import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  camposDiferentes,
  escreverNoEndereco,
  escreverOrdem,
  lerDoEndereco,
  lerOrdem,
  type Ordem,
  type Validos,
} from '../lib/filtros';

interface Opcoes<F, C extends string> {
  /** Os filtros do perfil. "Limpar" volta a eles. */
  padrao: F;
  validos: Validos<F>;
  /** Campos que a pessoa não muda, nem pelo endereço. */
  travados?: readonly (keyof F)[];
  campos: readonly C[];
  ordemPadrao: Ordem<C>;
}

/**
 * Filtro, ordem e página de uma lista, guardados no endereço: voltar devolve a
 * lista como estava, e dá para mandar o link. Mudar filtro ou ordem volta à
 * primeira página. `padrao` e `travados` precisam ser estáveis.
 */
export function useListaNoEndereco<F extends object, C extends string>({
  padrao,
  validos,
  travados,
  campos,
  ordemPadrao,
}: Opcoes<F, C>) {
  const [endereco, setEndereco] = useSearchParams();
  const filtros = useMemo(
    () => lerDoEndereco(endereco, padrao, validos, travados),
    [endereco, padrao, validos, travados],
  );
  const textoDaOrdem = endereco.get('ordem');
  const ordem = useMemo(
    () => lerOrdem(textoDaOrdem, campos, ordemPadrao),
    [textoDaOrdem, campos, ordemPadrao],
  );

  const ir = (novos: F, novaOrdem = ordem, pagina = 1) => {
    const novo = escreverNoEndereco(novos, padrao);
    const texto = escreverOrdem(novaOrdem);
    if (texto !== escreverOrdem(ordemPadrao)) novo.set('ordem', texto);
    if (pagina > 1) novo.set('pagina', String(pagina));
    setEndereco(novo, { replace: true });
  };

  return {
    filtros,
    ordem,
    /** A página do endereço; pode não existir mais, quem corta é a tela. */
    pedida: Math.trunc(Number(endereco.get('pagina'))) || 1,
    diferentes: camposDiferentes(filtros, padrao),
    filtrar: (mudanca: Partial<F>) => ir({ ...filtros, ...mudanca }),
    ordenarPor: (campo: C) =>
      ir(filtros, {
        campo,
        direcao: campo === ordem.campo && ordem.direcao === 'asc' ? 'desc' : 'asc',
      }),
    irPara: (pagina: number) => ir(filtros, ordem, pagina),
    limpar: () => ir(padrao),
  };
}
