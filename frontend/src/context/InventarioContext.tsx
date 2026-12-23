import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { useCarga } from '../hooks/useCarga';
import {
  createInventario as apiCreateInventario,
  deleteInventario as apiDeleteInventario,
  listInventarios,
  updateInventario as apiUpdateInventario,
} from '../services/controlapi';
import type { Inventario, InventarioCreate, InventarioUpdate } from '../types/inventarios.types';
import { usePatrimonios } from './PatrimoniosContext';

interface InventarioContextData {
  /** As sessões, sem os itens. Setores, categorias e pessoas vêm de `usePatrimonios`. */
  inventarios: Inventario[];
  /** Carga, erro e atualização valem para as sessões e para os cadastros que elas citam. */
  loading: boolean;
  atualizando: boolean;
  /** Só da carga. Falha ao gravar sobe para quem chamou. */
  error: string | null;
  createInventario: (data: InventarioCreate) => Promise<Inventario>;
  updateInventario: (id: number, data: InventarioUpdate) => Promise<void>;
  deleteInventario: (id: number) => Promise<void>;
  refreshData: () => Promise<void>;
  /** Busca por trás, ou espera a busca em andamento. */
  atualizar: () => Promise<void>;
}

const InventarioContext = createContext<InventarioContextData | undefined>(undefined);

const VAZIO: Inventario[] = [];
const buscar = async (): Promise<Inventario[]> => (await listInventarios()) || [];

// Sem log daqui: a API já registra tudo de inventário.
export function InventarioProvider({ children }: { children: ReactNode }) {
  const bens = usePatrimonios();
  const carga = useCarga(buscar, VAZIO);
  const { aplicar } = carga;

  const createInventario = useCallback(
    async (data: InventarioCreate) => {
      const nova: Inventario = await apiCreateInventario(data);
      aplicar((lista) => [...lista, nova]);
      return nova;
    },
    [aplicar],
  );

  const updateInventario = useCallback(
    async (id: number, data: InventarioUpdate) => {
      const mudada: Inventario = await apiUpdateInventario(id, data);
      aplicar((lista) => lista.map((i) => (i.id === id ? mudada : i)));
    },
    [aplicar],
  );

  const deleteInventario = useCallback(
    async (id: number) => {
      await apiDeleteInventario(id);
      aplicar((lista) => lista.filter((i) => i.id !== id));
    },
    [aplicar],
  );

  // Estáveis: a tela chama `atualizar` num efeito ao entrar.
  const { recarregar: recarregarLista, atualizar: atualizarLista } = carga;
  const { refreshData: recarregarBens, atualizar: atualizarBens } = bens;
  const refreshData = useCallback(
    async () => void (await Promise.all([recarregarLista(), recarregarBens()])),
    [recarregarLista, recarregarBens],
  );
  const atualizar = useCallback(
    async () => void (await Promise.all([atualizarLista(), atualizarBens()])),
    [atualizarLista, atualizarBens],
  );

  return (
    <InventarioContext.Provider
      value={{
        inventarios: carga.dados,
        loading: carga.carregando || bens.loading,
        atualizando: carga.atualizando || bens.atualizando,
        error: carga.erro ?? bens.error,
        createInventario,
        updateInventario,
        deleteInventario,
        refreshData,
        atualizar,
      }}
    >
      {children}
    </InventarioContext.Provider>
  );
}

export function useInventario(): InventarioContextData {
  const context = useContext(InventarioContext);
  if (!context) throw new Error('useInventario deve ser usado dentro de InventarioProvider');
  return context;
}
