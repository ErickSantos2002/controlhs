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

/** O que não gravou de cada item (`id`), campo a campo. */
export type Falhas = ReadonlyMap<number, ItemInventarioUpdate>;
const SEM_FALHAS: Falhas = new Map();

function semCampos(falhas: Falhas, id: number, campos: string[]): Falhas {
  const antes = falhas.get(id);
  if (!antes || !campos.some((c) => c in antes)) return falhas;
  const resto = Object.entries(antes).filter(([campo]) => !campos.includes(campo));
  const novas = new Map(falhas);
  if (resto.length) novas.set(id, Object.fromEntries(resto));
  else novas.delete(id);
  return novas;
}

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
  const [falhas, setFalhas] = useState(SEM_FALHAS);

  // O valor mais novo, para as funções abaixo não mudarem a cada desenho e
  // dois toques seguidos não lerem um estado velho.
  const itensRef = useRef<ItemInventario[]>([]);
  const gravandoRef = useRef(new Set<number>());
  const falhasRef = useRef(SEM_FALHAS);
  const trocarFalhas = useCallback((novas: Falhas) => {
    falhasRef.current = novas;
    setFalhas(novas);
  }, []);

  useEffect(() => {
    itensRef.current = [];
    gravandoRef.current = new Set();
    setInventario(null);
    setErro(null);
    setGravando(NENHUM);
    trocarFalhas(SEM_FALHAS);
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
  }, [id, trocarFalhas]);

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
        trocarFalhas(semCampos(falhasRef.current, itemId, Object.keys(mudanca)));
        return true;
      } catch (e) {
        trocarItem(antes);
        trocarFalhas(
          new Map(falhasRef.current).set(itemId, { ...falhasRef.current.get(itemId), ...mudanca }),
        );
        const bem = `${mostrarIdDoBem(antes.patrimonio_id)} ${antes.patrimonio?.nome ?? ''}`.trim();
        avisarErro(`Não gravou: ${bem}. ${motivo(e) ?? 'Tente de novo.'}`);
        return false;
      } finally {
        gravandoRef.current.delete(itemId);
        setGravando((s) => sem(s, itemId));
      }
    },
    [id, trocarItem, trocarFalhas],
  );

  const marcar = useCallback(
    async (itemId: number, situacao: SituacaoItem): Promise<boolean> => {
      const atual = itensRef.current.find((i) => i.id === itemId);
      // Já está assim. Depois de uma falha não dá para ter certeza (a resposta
      // pode ter se perdido com a gravação feita), e aí grava de novo.
      const duvida = falhasRef.current.get(itemId)?.situacao !== undefined;
      if (atual?.situacao === situacao && !duvida && !gravandoRef.current.has(itemId)) return true;
      // Só a situação: a API preserva a observação que não for enviada.
      return gravar(itemId, { situacao });
    },
    [gravar],
  );

  const salvarObservacao = useCallback(
    (itemId: number, texto: string) => gravar(itemId, { observacoes: texto.trim() || null }),
    [gravar],
  );

  /** A pessoa desistiu da observação que não gravou. */
  const esquecerObservacao = useCallback(
    (itemId: number) => trocarFalhas(semCampos(falhasRef.current, itemId, ['observacoes'])),
    [trocarFalhas],
  );

  /** Busca o que outras pessoas já conferiram. Sem rede, fica o que se sabe. */
  const atualizar = useCallback(async () => {
    try {
      const dados: InventarioComItens = await getInventario(id);
      if (gravandoRef.current.size > 0) return;
      itensRef.current = dados.itens;
      setInventario(dados);
    } catch {
      // Finalizar continua possível; se houver problema, a API recusa e avisa.
    }
  }, [id]);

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
    esquecerObservacao,
    atualizar,
    finalizar,
    cancelar,
  };
}
