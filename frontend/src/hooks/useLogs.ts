import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { mensagemDeErro } from '../lib/erros';
import { termoDaBusca } from '../lib/logs';
import { listLogs } from '../services/controlapi';
import type { Log } from '../types/logs.types';

export const LOGS_POR_PAGINA = 10;

interface Estado {
  /** O pedido que trouxe o que está na tela; nulo antes da primeira resposta. */
  pedido: string | null;
  logs: Log[];
  total: number;
  pagina: number;
  buscando: boolean;
  erro: string | null;
}
const VAZIO: Estado = { pedido: null, logs: [], total: 0, pagina: 1, buscando: true, erro: null };

/**
 * Uma página do log, buscada no servidor. `pagina` na resposta é a que está na
 * tela: pedir uma que não existe traz a última.
 */
export function useLogs(busca: string, pagina: number) {
  const [estado, setEstado] = useState(VAZIO);
  /** Só a rodada mais nova pode escrever no estado. */
  const rodada = useRef(0);
  const naTela = useRef<string | null>(null);

  const atualizar = useCallback(async () => {
    const minha = ++rodada.current;
    const pedido = JSON.stringify([busca, pagina]);
    const ler = (p: number) =>
      listLogs({
        skip: (p - 1) * LOGS_POR_PAGINA,
        limit: LOGS_POR_PAGINA,
        busca: termoDaBusca(busca) || undefined,
      });
    setEstado((e) => ({ ...e, buscando: true, erro: null }));
    try {
      let lida = Math.max(1, pagina);
      let resposta = await ler(lida);
      const ultima = Math.max(1, Math.ceil(resposta.total / LOGS_POR_PAGINA));
      if (lida > ultima && minha === rodada.current) resposta = await ler((lida = ultima));
      if (minha !== rodada.current) return;
      naTela.current = pedido;
      setEstado({
        pedido,
        logs: resposta.logs,
        total: resposta.total,
        pagina: lida,
        buscando: false,
        erro: null,
      });
    } catch (err) {
      if (minha !== rodada.current) return;
      if (naTela.current === pedido) {
        toast.error('Não foi possível atualizar. O que está na tela pode estar desatualizado.', {
          id: 'carga-desatualizada',
        });
        setEstado((e) => ({ ...e, buscando: false }));
        return;
      }
      // A lista de outra busca não pode passar por resultado desta.
      naTela.current = null;
      setEstado({
        ...VAZIO,
        buscando: false,
        erro: mensagemDeErro(err, 'Não foi possível carregar o log. Verifique sua conexão.'),
      });
    }
  }, [busca, pagina]);

  useEffect(() => {
    void atualizar();
    // Ao sair, a resposta que ainda vier não vale mais.
    return () => void rodada.current++;
  }, [atualizar]);

  return {
    logs: estado.logs,
    total: estado.total,
    pagina: estado.pagina,
    carregando: estado.pedido === null && estado.erro === null,
    atualizando: estado.pedido !== null && estado.buscando,
    erro: estado.erro,
    atualizar,
  };
}
