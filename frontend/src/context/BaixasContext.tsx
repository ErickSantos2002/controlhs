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
import { usePatrimonios } from './PatrimoniosContext';
import {
  listBaixas,
  createBaixa as apiCreateBaixa,
  aprovarBaixa as apiAprovarBaixa,
  rejeitarBaixa as apiRejeitarBaixa,
  createLog,
} from '../services/controlapi';
import type {
  Baixa,
  BaixaCreate,
  BaixaStatus,
  BaixaComStatus,
  BaixasKPIs,
  FiltrosBaixa,
  OrdenacaoBaixa,
  BaixasContextData,
} from '../types/baixas.types';
import { calcularStatusBaixa } from '../types/baixas.types';

// ========================================
// CONTEXT & PROVIDER
// ========================================

const BaixasContext = createContext<BaixasContextData | undefined>(undefined);

const ORDEM_PADRAO: OrdenacaoBaixa = { campo: 'id', direcao: 'desc' };
const VAZIO: Baixa[] = [];
const buscar = async (): Promise<Baixa[]> => (await listBaixas()) || [];

// Funções auxiliares para obter dados do localStorage
const getUserRoleFromStorage = (): string => {
  return localStorage.getItem('role')?.toLowerCase() || '';
};

const getUserIdFromStorage = (): string | null => {
  return localStorage.getItem('id');
};

// Inicializa filtros com base no usuário
const getInitialFilters = (): FiltrosBaixa => {
  const userRole = getUserRoleFromStorage();
  const userId = getUserIdFromStorage();

  // Administrador e Gerente: veem tudo
  if (['administrador', 'gerente'].includes(userRole)) {
    return {
      busca: '',
      status: 'todos',
      tipo: 'todos',
      patrimonio: 'todos',
      solicitante: 'todos',
      aprovador: 'todos',
      dataInicio: undefined,
      dataFim: undefined,
    };
  }

  // Gestor: vê todas as baixas
  if (userRole === 'gestor') {
    return {
      busca: '',
      status: 'todos',
      tipo: 'todos',
      patrimonio: 'todos',
      solicitante: 'todos',
      aprovador: 'todos',
      dataInicio: undefined,
      dataFim: undefined,
    };
  }

  // Usuario comum: vê apenas suas solicitações
  if (userId) {
    return {
      busca: '',
      status: 'todos',
      tipo: 'todos',
      patrimonio: 'todos',
      solicitante: userId,
      aprovador: 'todos',
      dataInicio: undefined,
      dataFim: undefined,
    };
  }

  // Fallback: sem filtro
  return {
    busca: '',
    status: 'todos',
    tipo: 'todos',
    patrimonio: 'todos',
    solicitante: 'todos',
    aprovador: 'todos',
    dataInicio: undefined,
    dataFim: undefined,
  };
};

export const BaixasProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  // ========================================
  // ESTADOS PRINCIPAIS
  // ========================================

  const { user } = useContext(AuthContext);
  const { dados: baixas, aplicar, ...carga } = useCarga(buscar, VAZIO);

  // Bens, categorias, setores e usuários são os mesmos da tela de Patrimônios.
  const bens = usePatrimonios();
  const { patrimonios, categorias, setores, usuarios, refreshData: recarregarBens } = bens;

  // ========================================
  // FILTROS E ORDENAÇÃO
  // ========================================

  const [filtros, setFiltros] = useState<FiltrosBaixa>(getInitialFilters());

  const [ordenacao, setOrdenacao] = useState<OrdenacaoBaixa>(ORDEM_PADRAO);

  const restaurarFiltros = useCallback(() => {
    setFiltros(getInitialFilters());
    setOrdenacao(ORDEM_PADRAO);
  }, []);

  // O provider monta antes do login: o filtro do perfil só existe depois dele.
  useEffect(restaurarFiltros, [restaurarFiltros, user?.id, user?.role]);

  // ========================================
  // INFORMAÇÕES DO USUÁRIO LOGADO
  // ========================================

  const getUserInfo = useCallback(() => {
    const userId = parseInt(localStorage.getItem('id') || '0');
    const role = localStorage.getItem('role')?.toLowerCase() || '';
    const username = localStorage.getItem('username') || '';

    // Busca o usuário completo para pegar o setor_id
    const user = usuarios.find((u) => u.id === userId);

    return {
      id: userId,
      username,
      role,
      setor_id: user?.setor_id,
    };
  }, [usuarios]);

  // ========================================
  // CÁLCULO DE STATUS
  // ========================================

  const getBaixaStatus = useCallback((baixa: Baixa): BaixaStatus => {
    if (baixa.rejeitado_por || baixa.data_rejeicao) {
      return 'rejeitada';
    }
    if (baixa.aprovado_por || baixa.data_aprovacao) {
      return 'aprovada';
    }
    return 'pendente';
  }, []);

  // ========================================
  // VERIFICAÇÕES DE PERMISSÃO
  // ========================================

  const podeAprovar = useCallback(
    (baixa: Baixa): boolean => {
      const { role } = getUserInfo();

      // Apenas administradores e gerentes podem aprovar baixas
      return role === 'administrador' || role === 'gerente';
    },
    [getUserInfo],
  );

  // ========================================
  // GRAVAÇÕES
  // ========================================

  // Falha sobe para quem chamou, que a mostra perto do que a pessoa fez.

  const createBaixa = useCallback(
    async (data: BaixaCreate): Promise<void> => {
      const nova: Baixa = await apiCreateBaixa(data);
      aplicar((lista) => [...lista, nova]);
      await createLog({
        acao: 'criar_baixa',
        entidade: 'baixa',
        entidade_id: nova.id,
        detalhes: { patrimonio_id: data.patrimonio_id, tipo: data.tipo, motivo: data.motivo },
      });
    },
    [aplicar],
  );

  const trocar = useCallback(
    (nova: Baixa) => aplicar((lista) => lista.map((b) => (b.id === nova.id ? nova : b))),
    [aplicar],
  );

  const aprovarBaixa = useCallback(
    async (id: number, observacoes?: string): Promise<void> => {
      const aprovada: Baixa = await apiAprovarBaixa(id, { observacoes: observacoes || undefined });
      trocar(aprovada);
      // A própria API marca o bem como baixado; aqui só se busca de novo.
      await recarregarBens();
      await createLog({
        acao: 'aprovar_baixa',
        entidade: 'baixa',
        entidade_id: id,
        detalhes: { patrimonio_id: aprovada.patrimonio_id, observacoes },
      });
    },
    [trocar, recarregarBens],
  );

  const rejeitarBaixa = useCallback(
    async (id: number, motivo: string): Promise<void> => {
      const rejeitada: Baixa = await apiRejeitarBaixa(id, { motivo_rejeicao: motivo });
      trocar(rejeitada);
      await createLog({
        acao: 'rejeitar_baixa',
        entidade: 'baixa',
        entidade_id: id,
        detalhes: { patrimonio_id: rejeitada.patrimonio_id, motivo_rejeicao: motivo },
      });
    },
    [trocar],
  );

  // ========================================
  // CÁLCULO DE KPIs
  // ========================================

  const kpis = useMemo((): BaixasKPIs => {
    const baixasComStatus = baixas.map((b) => ({
      ...b,
      status: getBaixaStatus(b),
    }));

    const mesAtual = new Date().getMonth();
    const anoAtual = new Date().getFullYear();

    const total = baixasComStatus.length;
    const pendentes = baixasComStatus.filter((b) => b.status === 'pendente')
      .length;

    const aprovadasMes = baixasComStatus.filter((b) => {
      if (b.status !== 'aprovada') return false;
      if (!b.criado_em) return false;
      const data = new Date(b.criado_em);
      return data.getMonth() === mesAtual && data.getFullYear() === anoAtual;
    }).length;

    const rejeitadasMes = baixasComStatus.filter((b) => {
      if (b.status !== 'rejeitada') return false;
      if (!b.criado_em) return false;
      const data = new Date(b.criado_em);
      return data.getMonth() === mesAtual && data.getFullYear() === anoAtual;
    }).length;

    return {
      total,
      pendentes,
      aprovadasMes,
      rejeitadasMes,
      valorTotalMes: 0, // Removido, mantido para compatibilidade
    };
  }, [baixas, getBaixaStatus]);

  // ========================================
  // FILTRAGEM E ORDENAÇÃO
  // ========================================

  const baixasFiltradas = useMemo((): BaixaComStatus[] => {
    let filtradas = baixas.map((b) => ({
      ...b,
      status: getBaixaStatus(b),
    }));

    // Filtro de busca geral
    if (filtros.busca) {
      const busca = filtros.busca.toLowerCase();
      filtradas = filtradas.filter((b) => {
        const patrimonio = patrimonios.find((p) => p.id === b.patrimonio_id);
        const nomePatrimonio = patrimonio?.nome.toLowerCase() || '';
        const motivo = b.motivo?.toLowerCase() || '';

        return nomePatrimonio.includes(busca) || motivo.includes(busca);
      });
    }

    // Filtro por status
    if (filtros.status !== 'todos') {
      filtradas = filtradas.filter((b) => b.status === filtros.status);
    }

    // Filtro por tipo
    if (filtros.tipo !== 'todos') {
      filtradas = filtradas.filter((b) => b.tipo === filtros.tipo);
    }

    // Filtro por patrimônio
    if (filtros.patrimonio !== 'todos') {
      const patrimonioId = parseInt(filtros.patrimonio);
      if (!isNaN(patrimonioId)) {
        filtradas = filtradas.filter((b) => b.patrimonio_id === patrimonioId);
      }
    }

    // Filtro por solicitante (removido - campo não existe na API)
    // if (filtros.solicitante !== 'todos') {
    //   const solicitanteId = parseInt(filtros.solicitante);
    //   if (!isNaN(solicitanteId)) {
    //     filtradas = filtradas.filter((b) => b.solicitante_id === solicitanteId);
    //   }
    // }

    // Filtro por aprovador
    if (filtros.aprovador !== 'todos') {
      const aprovadorId = parseInt(filtros.aprovador);
      if (!isNaN(aprovadorId)) {
        filtradas = filtradas.filter((b) => b.aprovado_por === aprovadorId);
      }
    }

    // Filtro por período (usando criado_em)
    if (filtros.dataInicio) {
      filtradas = filtradas.filter((b) => {
        if (!b.criado_em) return false;
        return new Date(b.criado_em) >= new Date(filtros.dataInicio!);
      });
    }

    if (filtros.dataFim) {
      filtradas = filtradas.filter((b) => {
        if (!b.criado_em) return false;
        return new Date(b.criado_em) <= new Date(filtros.dataFim!);
      });
    }

    // Aplicar ordenação
    filtradas.sort((a, b) => {
      let aVal: any;
      let bVal: any;

      switch (ordenacao.campo) {
        case 'patrimonio_nome':
          aVal = patrimonios.find((p) => p.id === a.patrimonio_id)?.nome || '';
          bVal = patrimonios.find((p) => p.id === b.patrimonio_id)?.nome || '';
          break;
        case 'solicitante_nome':
          // Campo solicitante_id não existe na API
          aVal = '';
          bVal = '';
          break;
        case 'aprovador_nome':
          aVal = usuarios.find((u) => u.id === a.aprovado_por)?.username || '';
          bVal = usuarios.find((u) => u.id === b.aprovado_por)?.username || '';
          break;
        case 'status':
          aVal = a.status;
          bVal = b.status;
          break;
        default:
          aVal = a[ordenacao.campo as keyof BaixaComStatus];
          bVal = b[ordenacao.campo as keyof BaixaComStatus];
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

    return filtradas;
  }, [
    baixas,
    patrimonios,
    setores,
    usuarios,
    filtros,
    ordenacao,
    getBaixaStatus,
  ]);

  // ========================================
  // CONTEXT VALUE
  // ========================================

  const contextValue: BaixasContextData = {
    // Dados
    baixas,
    patrimonios,
    categorias,
    setores,
    usuarios,

    // Filtros e Ordenação
    filtros,
    setFiltros,
    restaurarFiltros,
    ordenacao,
    setOrdenacao,

    // Estados
    loading: carga.carregando || bens.loading,
    atualizando: carga.atualizando || bens.atualizando,
    error: carga.erro ?? bens.error,

    // Dados computados
    baixasFiltradas,
    kpis,

    // Funções CRUD
    createBaixa,

    // Funções especiais
    aprovarBaixa,
    rejeitarBaixa,

    // Funções de verificação
    getBaixaStatus,
    podeAprovar,

    // Atualização
    refreshData: async () => void (await Promise.all([carga.recarregar(), recarregarBens()])),
    atualizar: async () => void (await Promise.all([carga.atualizar(), bens.atualizar()])),
  };

  return (
    <BaixasContext.Provider value={contextValue}>
      {children}
    </BaixasContext.Provider>
  );
};

// ========================================
// HOOK CUSTOMIZADO
// ========================================

export const useBaixas = () => {
  const context = useContext(BaixasContext);
  if (!context) {
    throw new Error('useBaixas deve ser usado dentro de BaixasProvider');
  }
  return context;
};
