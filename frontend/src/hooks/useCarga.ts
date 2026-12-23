import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';
import { mensagemDeErro } from '../lib/erros';

interface Estado<T> {
  dados: T;
  carregado: boolean;
  buscando: boolean;
  erro: string | null;
}

const SEM_CONEXAO = 'Não foi possível carregar os dados. Verifique sua conexão.';

/**
 * Carga de um domínio (bens, transferências, baixas).
 *
 * Só busca com token: sem ele a API responde 401, e o interceptador mandaria
 * para /login no meio da volta da Microsoft. Quando o token muda, o que havia
 * na tela é de outra pessoa: esvazia, busca de novo e descarta as respostas
 * atrasadas. Com dado na tela, buscar de novo não liga o `carregando` nem o
 * `erro`; se falhar, o dado fica e sai um aviso.
 *
 * `buscar` e `vazio` precisam ser estáveis (fora do componente).
 */
export function useCarga<T>(buscar: () => Promise<T>, vazio: T) {
  const { token } = useContext(AuthContext);
  const [estado, setEstado] = useState<Estado<T>>({
    dados: vazio,
    carregado: false,
    buscando: false,
    erro: null,
  });
  /** Só a rodada mais nova pode escrever no estado. */
  const rodada = useRef(0);
  const emAndamento = useRef<Promise<void> | null>(null);
  const tokenDaCarga = useRef<string | null>(null);
  /** Já há dado desta pessoa na tela. */
  const carregou = useRef(false);

  /** Começa uma busca nova; a que estiver em andamento é descartada. */
  const recarregar = useCallback((): Promise<void> => {
    if (!token) return Promise.resolve();
    tokenDaCarga.current = token;
    const minha = ++rodada.current;

    const executar = async () => {
      let resultado: Partial<Estado<T>>;
      try {
        resultado = { dados: await buscar(), carregado: true };
      } catch (err) {
        resultado = { erro: mensagemDeErro(err, SEM_CONEXAO) };
      }
      // Quem esperava por esta rodada passa a esperar pela que a substituiu.
      if (minha !== rodada.current) return emAndamento.current ?? undefined;
      emAndamento.current = null;
      if (resultado.carregado) carregou.current = true;
      else if (carregou.current) {
        resultado = {};
        toast.error('Não foi possível atualizar. O que está na tela pode estar desatualizado.', {
          id: 'carga-desatualizada',
        });
      }
      setEstado((e) => ({ ...e, ...resultado, buscando: false }));
    };

    setEstado((e) => ({ ...e, buscando: true, erro: null }));
    const promessa = executar();
    emAndamento.current = promessa;
    return promessa;
  }, [token, buscar]);

  /** Busca, ou espera a busca que já está em andamento. */
  const atualizar = useCallback(
    () => emAndamento.current ?? recarregar(),
    [recarregar],
  );

  /** Aplica aqui o que acabou de ser gravado na API. */
  const aplicar = useCallback(
    (mudar: (dados: T) => T) => {
      setEstado((e) => ({ ...e, dados: mudar(e.dados) }));
      // A busca em andamento pode ter saído antes da gravação e desfazê-la.
      if (emAndamento.current) void recarregar();
    },
    [recarregar],
  );

  useEffect(() => {
    // A tela (filha) monta antes deste efeito e já pode ter pedido a carga.
    if (token && tokenDaCarga.current === token) return;
    rodada.current++;
    emAndamento.current = null;
    tokenDaCarga.current = null;
    carregou.current = false;
    setEstado({ dados: vazio, carregado: false, buscando: false, erro: null });
    if (token) void recarregar();
  }, [token, recarregar, vazio]);

  return {
    dados: estado.dados,
    carregando: !estado.carregado && estado.erro === null,
    atualizando: estado.carregado && estado.buscando,
    erro: estado.erro,
    aplicar,
    atualizar,
    recarregar,
  };
}
