import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { contarItens, mostrarIdDoBem } from '../lib/conferencia';
import {
  atualizarItemInventario,
  cancelarInventario,
  finalizarInventario,
  getInventario,
} from '../services/controlapi';
import type {
  InventarioComItens,
  ItemInventario,
  ItemInventarioUpdate,
  SituacaoItem,
} from '../types/inventarios.types';

const NENHUM: ReadonlySet<number> = new Set();

const motivo = (erro: unknown): string | undefined => {
  const detalhe = (erro as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detalhe === 'string' ? detalhe : undefined;
};

const avisarErro = (texto: string) => toast.error(texto, { duration: 8000 });

const com = (conjunto: ReadonlySet<number>, id: number) => new Set(conjunto).add(id);
const sem = (conjunto: ReadonlySet<number>, id: number) =>
  conjunto.has(id) ? new Set([...conjunto].filter((x) => x !== id)) : conjunto;

/**
 * Uma sessão de conferência. Marcar muda a tela na hora e grava em seguida; se
 * a API recusar, só aquele item volta ao que era.
 */
export function useConferencia(id: number) {
  const [inventario, setInventario] = useState<InventarioComItens | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [gravando, setGravando] = useState(NENHUM);
  /** Itens cuja última gravação falhou. */
  const [falhas, setFalhas] = useState(NENHUM);

  // O valor mais novo, para as funções abaixo não mudarem a cada desenho e
  // dois toques seguidos não lerem um estado velho.
  const itensRef = useRef<ItemInventario[]>([]);
  const gravandoRef = useRef(new Set<number>());

  useEffect(() => {
    itensRef.current = [];
    gravandoRef.current = new Set();
    setInventario(null);
    setErro(null);
    setGravando(NENHUM);
    setFalhas(NENHUM);
    if (!Number.isInteger(id)) {
      setErro('Inventário não encontrado.');
      setCarregando(false);
      return;
    }

    let vivo = true;
    setCarregando(true);
    getInventario(id)
      .then((dados: InventarioComItens) => {
        if (!vivo) return;
        itensRef.current = dados.itens;
        setInventario(dados);
      })
      .catch((e: unknown) => {
        if (vivo) setErro(motivo(e) ?? 'Não foi possível carregar o inventário.');
      })
      .finally(() => {
        if (vivo) setCarregando(false);
      });
    return () => {
      vivo = false;
    };
  }, [id]);

  const trocarItem = useCallback((novo: ItemInventario) => {
    itensRef.current = itensRef.current.map((i) => (i.id === novo.id ? novo : i));
    const itens = itensRef.current;
    setInventario((atual) => atual && { ...atual, itens });
  }, []);

  const gravar = useCallback(
    async (itemId: number, mudanca: ItemInventarioUpdate): Promise<boolean> => {
      const antes = itensRef.current.find((i) => i.id === itemId);
      if (!antes || gravandoRef.current.has(itemId)) return false;

      gravandoRef.current.add(itemId);
      setGravando((s) => com(s, itemId));
      trocarItem({ ...antes, ...mudanca } as ItemInventario);
      try {
        const salvo: ItemInventario = await atualizarItemInventario(id, itemId, mudanca);
        trocarItem({ ...salvo, patrimonio: salvo.patrimonio ?? antes.patrimonio });
        setFalhas((s) => sem(s, itemId));
        return true;
      } catch (e) {
        trocarItem(antes);
        setFalhas((s) => com(s, itemId));
        const bem = `${mostrarIdDoBem(antes.patrimonio_id)} ${antes.patrimonio?.nome ?? ''}`.trim();
        avisarErro(`Não gravou: ${bem}. ${motivo(e) ?? 'Tente de novo.'}`);
        return false;
      } finally {
        gravandoRef.current.delete(itemId);
        setGravando((s) => sem(s, itemId));
      }
    },
    [id, trocarItem],
  );

  const marcar = useCallback(
    async (itemId: number, situacao: SituacaoItem): Promise<boolean> => {
      const atual = itensRef.current.find((i) => i.id === itemId);
      if (atual?.situacao === situacao && !gravandoRef.current.has(itemId)) {
        // Já está assim no servidor: se havia falha pendente, está resolvida.
        setFalhas((s) => sem(s, itemId));
        return true;
      }
      // Só a situação: a API preserva a observação que não for enviada.
      return gravar(itemId, { situacao });
    },
    [gravar],
  );

  const salvarObservacao = useCallback(
    (itemId: number, texto: string) => gravar(itemId, { observacoes: texto.trim() || null }),
    [gravar],
  );

  const finalizar = useCallback(
    async (observacao: string): Promise<boolean> => {
      try {
        await finalizarInventario(id, { observacoes_finais: observacao.trim() || null });
        return true;
      } catch (e) {
        avisarErro(motivo(e) ?? 'Não foi possível finalizar o inventário.');
        return false;
      }
    },
    [id],
  );

  const cancelar = useCallback(async (): Promise<boolean> => {
    try {
      await cancelarInventario(id);
      return true;
    } catch (e) {
      avisarErro(motivo(e) ?? 'Não foi possível cancelar o inventário.');
      return false;
    }
  }, [id]);

  const itens = inventario?.itens;
  const numeros = useMemo(() => contarItens(itens ?? []), [itens]);

  return {
    inventario,
    carregando,
    erro,
    numeros,
    gravando,
    falhas,
    marcar,
    salvarObservacao,
    finalizar,
    cancelar,
  };
}
