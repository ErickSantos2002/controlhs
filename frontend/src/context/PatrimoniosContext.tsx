import React, {
  createContext,
  useContext,
  useCallback,
} from 'react';
import { useCarga } from '../hooks/useCarga';
import {
  listPatrimonios,
  createPatrimonio as apiCreatePatrimonio,
  updatePatrimonio as apiUpdatePatrimonio,
  deletePatrimonio as apiDeletePatrimonio,
  listCategorias,
  listSetores,
  listUsuarios,
} from '../services/controlapi';
import type {
  Patrimonio,
  PatrimonioCreate,
  PatrimonioUpdate,
  Categoria,
  Setor,
  Usuario,
  Cadastros,
  PatrimoniosContextData,
} from '../types/patrimonios.types';

// ========================================
// CONTEXT & PROVIDER
// ========================================

const PatrimoniosContext = createContext<PatrimoniosContextData | undefined>(
  undefined,
);

const VAZIO = {
  patrimonios: [] as Patrimonio[],
  categorias: [] as Categoria[],
  setores: [] as Setor[],
  usuarios: [] as Usuario[],
};

async function buscarTudo(): Promise<typeof VAZIO> {
  const [patrimonios, categorias, setores, usuarios] = await Promise.all([
    listPatrimonios(),
    listCategorias(),
    listSetores(),
    listUsuarios(),
  ]);
  return {
    patrimonios: patrimonios || [],
    categorias: categorias || [],
    setores: setores || [],
    usuarios: usuarios || [],
  };
}

export const PatrimoniosProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  // ========================================
  // ESTADOS PRINCIPAIS
  // ========================================

  const { dados, carregando, atualizando, erro, aplicar, atualizar, recarregar } = useCarga(
    buscarTudo,
    VAZIO,
  );
  const { patrimonios, categorias, setores, usuarios } = dados;
  const aplicarBens = useCallback(
    (mudar: (bens: Patrimonio[]) => Patrimonio[]) =>
      aplicar((d) => ({ ...d, patrimonios: mudar(d.patrimonios) })),
    [aplicar],
  );

  const aplicarCadastros = useCallback(
    (mudar: (cadastros: Cadastros) => Cadastros) => aplicar((d) => ({ ...d, ...mudar(d) })),
    [aplicar],
  );

  // ========================================
  // FUNÇÕES CRUD
  // ========================================

  // Falha sobe para quem chamou, que a mostra perto do que a pessoa fez.
  const createPatrimonio = useCallback(
    async (data: PatrimonioCreate): Promise<Patrimonio> => {
      const novo = await apiCreatePatrimonio(data);
      aplicarBens((bens) => [...bens, novo]);
      return novo;
    },
    [aplicarBens],
  );

  const updatePatrimonio = useCallback(
    async (id: number, data: PatrimonioUpdate): Promise<Patrimonio> => {
      const atualizado = await apiUpdatePatrimonio(id, data);
      aplicarBens((bens) => bens.map((b) => (b.id === id ? atualizado : b)));
      return atualizado;
    },
    [aplicarBens],
  );

  const deletePatrimonio = useCallback(
    async (id: number): Promise<void> => {
      await apiDeletePatrimonio(id);
      aplicarBens((bens) => bens.filter((b) => b.id !== id));
    },
    [aplicarBens],
  );

  // ========================================
  // CONTEXT VALUE
  // ========================================

  const contextValue: PatrimoniosContextData = {
    // Dados
    patrimonios,
    categorias,
    setores,
    usuarios,

    // Estados
    loading: carregando,
    atualizando,
    error: erro,

    // Funções
    createPatrimonio,
    updatePatrimonio,
    deletePatrimonio,
    aplicarCadastros,
    refreshData: recarregar,
    atualizar,
  };

  return (
    <PatrimoniosContext.Provider value={contextValue}>
      {children}
    </PatrimoniosContext.Provider>
  );
};

// ========================================
// HOOK CUSTOMIZADO
// ========================================

export const usePatrimonios = () => {
  const context = useContext(PatrimoniosContext);
  if (!context) {
    throw new Error(
      'usePatrimonios deve ser usado dentro de PatrimoniosProvider',
    );
  }
  return context;
};
