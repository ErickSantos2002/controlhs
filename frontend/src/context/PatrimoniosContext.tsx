import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { useCarga } from '../hooks/useCarga';
import { AuthContext } from './AuthContext';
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
  FiltrosPatrimonio,
  OrdenacaoPatrimonio,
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

// 🆕 Função auxiliar para obter role do usuário do localStorage
const getUserRoleFromStorage = (): string => {
  return localStorage.getItem('role')?.toLowerCase() || '';
};

// 🆕 Função auxiliar para obter ID do usuário do localStorage
const getUserIdFromStorage = (): string | null => {
  return localStorage.getItem('id');
};

export const PatrimoniosProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  // ========================================
  // ESTADOS PRINCIPAIS
  // ========================================

  const { user } = useContext(AuthContext);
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

  // ========================================
  // FILTROS E ORDENAÇÃO - 🆕 INICIALIZAÇÃO INTELIGENTE
  // ========================================

  // 🔥 SOLUÇÃO: Inicializa filtros ANTES do carregamento
  const getInitialFilters = (): FiltrosPatrimonio => {
    const userRole = getUserRoleFromStorage();
    const userId = getUserIdFromStorage();

    // 🎯 NOVA LÓGICA DE FILTROS POR ROLE
    
    // Administrador e Gerente: veem tudo
    if (['administrador', 'gerente'].includes(userRole)) {
      return {
        busca: '',
        categoria: 'todas',
        setor: 'todos',
        status: 'todos',
        responsavel: 'todos',
        dataInicio: undefined,
        dataFim: undefined,
      };
    }

    // Gestor: vê apenas do setor dele (precisa buscar o setor do usuário)
    if (userRole === 'gestor') {
      const setorId = localStorage.getItem('setor_id'); // 🆕 Precisa salvar no login!
      
      return {
        busca: '',
        categoria: 'todas',
        setor: setorId || 'todos', // 🎯 Filtra por setor
        status: 'todos',
        responsavel: 'todos',
        dataInicio: undefined,
        dataFim: undefined,
      };
    }

    // Usuario comum: vê apenas os patrimônios dele
    if (userId) {
      return {
        busca: '',
        categoria: 'todas',
        setor: 'todos',
        status: 'todos',
        responsavel: userId, // 🎯 Filtra por responsável
        dataInicio: undefined,
        dataFim: undefined,
      };
    }

    // Fallback: sem filtro
    return {
      busca: '',
      categoria: 'todas',
      setor: 'todos',
      status: 'todos',
      responsavel: 'todos',
      dataInicio: undefined,
      dataFim: undefined,
    };
  };

  const [filtros, setFiltros] = useState<FiltrosPatrimonio>(getInitialFilters());

  const [ordenacao, setOrdenacao] = useState<OrdenacaoPatrimonio>({
    campo: 'id',
    direcao: 'asc',
  });

  useEffect(() => {
    setFiltros(getInitialFilters());
  }, [user?.id, user?.role]);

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
  // FILTRAGEM E ORDENAÇÃO
  // ========================================

  const patrimoniosFiltrados = useMemo(() => {
    let filtrados = [...patrimonios];

    // Filtro de busca geral (nome, descrição, número de série)
    if (filtros.busca) {
      const busca = filtros.busca.toLowerCase();
      filtrados = filtrados.filter(
        (p) =>
          p.nome.toLowerCase().includes(busca) ||
          p.descricao?.toLowerCase().includes(busca) ||
          p.numero_serie?.toLowerCase().includes(busca),
      );
    }

    // Filtro por categoria
    if (filtros.categoria !== 'todas') {
      const categoriaId = parseInt(filtros.categoria);
      if (!isNaN(categoriaId)) {
        filtrados = filtrados.filter((p) => p.categoria_id === categoriaId);
      }
    }

    // Filtro por setor
    if (filtros.setor !== 'todos') {
      const setorId = parseInt(filtros.setor);
      if (!isNaN(setorId)) {
        filtrados = filtrados.filter((p) => p.setor_id === setorId);
      }
    }

    // Filtro por status
    if (filtros.status !== 'todos') {
      filtrados = filtrados.filter((p) => p.status === filtros.status);
    }

    // Filtro por responsável
    if (filtros.responsavel !== 'todos') {
      const responsavelId = parseInt(filtros.responsavel);
      if (!isNaN(responsavelId)) {
        filtrados = filtrados.filter((p) => p.responsavel_id === responsavelId);
      }
    }

    // Filtro por período de aquisição
    if (filtros.dataInicio) {
      filtrados = filtrados.filter((p) => {
        if (!p.data_aquisicao) return false;
        return new Date(p.data_aquisicao) >= new Date(filtros.dataInicio!);
      });
    }

    if (filtros.dataFim) {
      filtrados = filtrados.filter((p) => {
        if (!p.data_aquisicao) return false;
        return new Date(p.data_aquisicao) <= new Date(filtros.dataFim!);
      });
    }

    // Aplicar ordenação
    filtrados.sort((a, b) => {
      let aVal: any;
      let bVal: any;

      // Determinar valores para comparação baseado no campo
      switch (ordenacao.campo) {
        case 'categoria_nome':
          aVal = categorias.find((c) => c.id === a.categoria_id)?.nome || '';
          bVal = categorias.find((c) => c.id === b.categoria_id)?.nome || '';
          break;
        case 'setor_nome':
          aVal = setores.find((s) => s.id === a.setor_id)?.nome || '';
          bVal = setores.find((s) => s.id === b.setor_id)?.nome || '';
          break;
        case 'responsavel_nome':
          aVal =
            usuarios.find((u) => u.id === a.responsavel_id)?.username || '';
          bVal =
            usuarios.find((u) => u.id === b.responsavel_id)?.username || '';
          break;
        default:
          aVal = a[ordenacao.campo as keyof Patrimonio];
          bVal = b[ordenacao.campo as keyof Patrimonio];
      }

      // Tratar valores nulos/undefined
      if (aVal == null) aVal = '';
      if (bVal == null) bVal = '';

      // Comparação
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return ordenacao.direcao === 'asc'
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      }

      if (ordenacao.direcao === 'asc') {
        return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
      } else {
        return aVal < bVal ? 1 : aVal > bVal ? -1 : 0;
      }
    });

    return filtrados;
  }, [patrimonios, categorias, setores, usuarios, filtros, ordenacao]);

  // ========================================
  // CONTEXT VALUE
  // ========================================

  const contextValue: PatrimoniosContextData = {
    // Dados
    patrimonios,
    categorias,
    setores,
    usuarios,

    // Filtros e Ordenação
    filtros,
    setFiltros,
    ordenacao,
    setOrdenacao,

    // Estados
    loading: carregando,
    atualizando,
    error: erro,

    // Dados computados
    patrimoniosFiltrados,

    // Funções
    createPatrimonio,
    updatePatrimonio,
    deletePatrimonio,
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