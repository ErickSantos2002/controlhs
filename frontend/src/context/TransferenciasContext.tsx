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
  listTransferencias,
  createTransferencia as apiCreateTransferencia,
  deleteTransferencia as apiDeleteTransferencia,
  // 🆕 NOVOS IMPORTS
  aprovarTransferencia as apiAprovarTransferencia,
  rejeitarTransferencia as apiRejeitarTransferencia,
  efetivarTransferencia as apiEfetivarTransferencia,
} from '../services/controlapi';
import { registrarNoLog } from '../lib/registro';
import type {
  Transferencia,
  TransferenciaCreate,
  TransferenciaStatus,
  TransferenciaComStatus,
  TransferenciasKPIs,
  FiltrosTransferencia,
  OrdenacaoTransferencia,
  TransferenciasContextData,
} from '../types/transferencias.types';
import { calcularStatusTransferencia } from '../types/transferencias.types';

// ========================================
// CONTEXT & PROVIDER
// ========================================

const TransferenciasContext = createContext<
  TransferenciasContextData | undefined
>(undefined);

const ORDEM_PADRAO: OrdenacaoTransferencia = { campo: 'id', direcao: 'desc' };
const VAZIO: Transferencia[] = [];
const buscar = async (): Promise<Transferencia[]> => (await listTransferencias()) || [];

// 🆕 Funções auxiliares para obter dados do localStorage
const getUserRoleFromStorage = (): string => {
  return localStorage.getItem('role')?.toLowerCase() || '';
};

const getUserIdFromStorage = (): string | null => {
  return localStorage.getItem('id');
};

// 🆕 Inicializa filtros com base no usuário
const getInitialFilters = (): FiltrosTransferencia => {
  const userRole = getUserRoleFromStorage();
  const userId = getUserIdFromStorage();

  // 🎯 NOVA LÓGICA DE FILTROS POR ROLE

  // Administrador e Gerente: veem tudo
  if (['administrador', 'gerente'].includes(userRole)) {
    return {
      busca: '',
      status: 'todos',
      setor: 'todos',
      responsavel: 'todos',
      patrimonio: 'todos',
      solicitante: 'todos',
      aprovador: 'todos',
      dataInicio: undefined,
      dataFim: undefined,
    };
  }

  // Gestor: vê apenas transferências do setor dele
  if (userRole === 'gestor') {
    const setorId = localStorage.getItem('setor_id');
    
    return {
      busca: '',
      status: 'todos',
      setor: setorId || 'todos', // 🎯 Filtra por setor (origem OU destino)
      responsavel: 'todos',
      patrimonio: 'todos',
      solicitante: 'todos',
      aprovador: 'todos',
      dataInicio: undefined,
      dataFim: undefined,
    };
  }

  // Usuario comum: vê apenas transferências onde ele é responsável
  if (userId) {
    return {
      busca: '',
      status: 'todos',
      setor: 'todos',
      responsavel: userId, // 🎯 Filtra por responsável (origem OU destino)
      patrimonio: 'todos',
      solicitante: 'todos',
      aprovador: 'todos',
      dataInicio: undefined,
      dataFim: undefined,
    };
  }

  // Fallback: sem filtro
  return {
    busca: '',
    status: 'todos',
    setor: 'todos',
    responsavel: 'todos',
    patrimonio: 'todos',
    solicitante: 'todos',
    aprovador: 'todos',
    dataInicio: undefined,
    dataFim: undefined,
  };
};

export const TransferenciasProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  // ========================================
  // ESTADOS PRINCIPAIS
  // ========================================

  const { user } = useContext(AuthContext);
  const { dados: transferencias, aplicar, ...carga } = useCarga(buscar, VAZIO);

  // Bens, categorias, setores e usuários são os mesmos da tela de Patrimônios.
  const bens = usePatrimonios();
  const { patrimonios, categorias, setores, usuarios, refreshData: recarregarBens } = bens;

  // ========================================
  // FILTROS E ORDENAÇÃO
  // ========================================

  // 🆕 Filtros inicializados de forma inteligente
  const [filtros, setFiltros] = useState<FiltrosTransferencia>(getInitialFilters());

  const [ordenacao, setOrdenacao] = useState<OrdenacaoTransferencia>(ORDEM_PADRAO);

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
  // 🆕 CÁLCULO DE STATUS (NOVA LÓGICA)
  // ========================================

  const getTransferenciaStatus = calcularStatusTransferencia;

  // ========================================
  // VERIFICAÇÕES DE PERMISSÃO
  // ========================================

  const podeAprovar = useCallback(
    (transferencia: Transferencia): boolean => {
      const { role, setor_id } = getUserInfo();

      if (role === 'administrador') return true;

      if (role === 'gestor') {
        // Gestor só aprova se for do setor origem ou destino
        return (
          setor_id === transferencia.setor_origem_id ||
          setor_id === transferencia.setor_destino_id
        );
      }

      return false;
    },
    [getUserInfo],
  );

  const podeEfetivar = useCallback(
    (transferencia: Transferencia): boolean => {
      const { role } = getUserInfo();
      const status = getTransferenciaStatus(transferencia);

      // Só pode efetivar se estiver aprovada (não concluída)
      if (status !== 'aprovada') return false;

      return ['administrador', 'gestor'].includes(role);
    },
    [getUserInfo, getTransferenciaStatus],
  );

  const verificarTransferenciaPendente = useCallback(
    (patrimonio_id: number): boolean => {
      return transferencias.some((t) => {
        const status = getTransferenciaStatus(t);
        return t.patrimonio_id === patrimonio_id && status === 'pendente';
      });
    },
    [transferencias, getTransferenciaStatus],
  );

  // ========================================
  // GRAVAÇÕES
  // ========================================

  // Falha sobe para quem chamou, que a mostra perto do que a pessoa fez.

  const createTransferencia = useCallback(
    async (data: TransferenciaCreate): Promise<void> => {
      const nova: Transferencia = await apiCreateTransferencia(data);
      aplicar((lista) => [...lista, nova]);
      await registrarNoLog({
        acao: 'criar_transferencia',
        entidade: 'transferencia',
        entidade_id: nova.id,
        detalhes: { patrimonio_id: data.patrimonio_id, motivo: data.motivo },
      });
    },
    [aplicar],
  );

  const deleteTransferencia = useCallback(
    async (id: number): Promise<void> => {
      await apiDeleteTransferencia(id);
      aplicar((lista) => lista.filter((t) => t.id !== id));
      await registrarNoLog({
        acao: 'excluir_transferencia',
        entidade: 'transferencia',
        entidade_id: id,
        detalhes: {},
      });
    },
    [aplicar],
  );

  const trocar = useCallback(
    (nova: Transferencia) => aplicar((lista) => lista.map((t) => (t.id === nova.id ? nova : t))),
    [aplicar],
  );

  const aprovarTransferencia = useCallback(
    async (id: number, observacoes?: string, efetivarAutomaticamente = false): Promise<void> => {
      trocar(
        await apiAprovarTransferencia(id, {
          observacoes,
          efetivar_automaticamente: efetivarAutomaticamente,
        }),
      );
      // Efetivar muda o setor e o responsável do bem.
      if (efetivarAutomaticamente) await recarregarBens();
    },
    [trocar, recarregarBens],
  );

  const rejeitarTransferencia = useCallback(
    async (id: number, motivo: string): Promise<void> => {
      trocar(await apiRejeitarTransferencia(id, { motivo_rejeicao: motivo }));
    },
    [trocar],
  );

  const efetivarTransferencia = useCallback(
    async (id: number): Promise<void> => {
      trocar(await apiEfetivarTransferencia(id));
      await recarregarBens();
    },
    [trocar, recarregarBens],
  );

  // ========================================
  // CÁLCULO DE KPIs
  // ========================================

  const kpis = useMemo((): TransferenciasKPIs => {
    const transferenciasComStatus = transferencias.map((t) => ({
      ...t,
      status: getTransferenciaStatus(t),
    }));

    const mesAtual = new Date().getMonth();
    const anoAtual = new Date().getFullYear();

    const total = transferenciasComStatus.length;
    const pendentes = transferenciasComStatus.filter(
      (t) => t.status === 'pendente',
    ).length;

    const aprovadasMes = transferenciasComStatus.filter((t) => {
      if (t.status !== 'aprovada' && t.status !== 'concluida') return false;
      if (!t.criado_em) return false;
      const data = new Date(t.criado_em);
      return data.getMonth() === mesAtual && data.getFullYear() === anoAtual;
    }).length;

    const rejeitadasMes = transferenciasComStatus.filter((t) => {
      if (t.status !== 'rejeitada') return false;
      if (!t.criado_em) return false;
      const data = new Date(t.criado_em);
      return data.getMonth() === mesAtual && data.getFullYear() === anoAtual;
    }).length;

    return {
      total,
      pendentes,
      aprovadasMes,
      rejeitadasMes,
    };
  }, [transferencias, getTransferenciaStatus]);

  // ========================================
  // 🆕 FILTRAGEM E ORDENAÇÃO (MODIFICADO)
  // ========================================

  const transferenciasFiltradas = useMemo((): TransferenciaComStatus[] => {
    let filtradas = transferencias.map((t) => ({
      ...t,
      status: getTransferenciaStatus(t),
    }));

    // Filtro de busca geral
    if (filtros.busca) {
      const busca = filtros.busca.toLowerCase();
      filtradas = filtradas.filter((t) => {
        const patrimonio = patrimonios.find((p) => p.id === t.patrimonio_id);
        const nomePatrimonio = patrimonio?.nome.toLowerCase() || '';
        const motivo = t.motivo?.toLowerCase() || '';

        return nomePatrimonio.includes(busca) || motivo.includes(busca);
      });
    }

    // Filtro por status
    if (filtros.status !== 'todos') {
      filtradas = filtradas.filter((t) => t.status === filtros.status);
    }

    // 🆕 Filtro por setor UNIFICADO (origem OU destino)
    if (filtros.setor !== 'todos') {
      const setorId = parseInt(filtros.setor);
      if (!isNaN(setorId)) {
        filtradas = filtradas.filter(
          (t) =>
            t.setor_origem_id === setorId || t.setor_destino_id === setorId,
        );
      }
    }

    // 🆕 Filtro por responsável UNIFICADO (origem OU destino)
    if (filtros.responsavel !== 'todos') {
      const responsavelId = parseInt(filtros.responsavel);
      if (!isNaN(responsavelId)) {
        filtradas = filtradas.filter(
          (t) =>
            t.responsavel_origem_id === responsavelId ||
            t.responsavel_destino_id === responsavelId,
        );
      }
    }

    // Filtro por patrimônio
    if (filtros.patrimonio !== 'todos') {
      const patrimonioId = parseInt(filtros.patrimonio);
      if (!isNaN(patrimonioId)) {
        filtradas = filtradas.filter((t) => t.patrimonio_id === patrimonioId);
      }
    }

    // Filtro por solicitante
    if (filtros.solicitante !== 'todos') {
      const solicitanteId = parseInt(filtros.solicitante);
      if (!isNaN(solicitanteId)) {
        filtradas = filtradas.filter((t) => t.solicitante_id === solicitanteId);
      }
    }

    // Filtro por aprovador
    if (filtros.aprovador !== 'todos') {
      const aprovadorId = parseInt(filtros.aprovador);
      if (!isNaN(aprovadorId)) {
        filtradas = filtradas.filter((t) => t.aprovado_por === aprovadorId);
      }
    }

    // Filtro por período
    if (filtros.dataInicio) {
      filtradas = filtradas.filter((t) => {
        if (!t.data_transferencia) return false;
        return new Date(t.data_transferencia) >= new Date(filtros.dataInicio!);
      });
    }

    if (filtros.dataFim) {
      filtradas = filtradas.filter((t) => {
        if (!t.data_transferencia) return false;
        return new Date(t.data_transferencia) <= new Date(filtros.dataFim!);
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
        case 'setor_origem_nome':
          aVal = setores.find((s) => s.id === a.setor_origem_id)?.nome || '';
          bVal = setores.find((s) => s.id === b.setor_origem_id)?.nome || '';
          break;
        case 'setor_destino_nome':
          aVal = setores.find((s) => s.id === a.setor_destino_id)?.nome || '';
          bVal = setores.find((s) => s.id === b.setor_destino_id)?.nome || '';
          break;
        case 'responsavel_origem_nome':
          aVal =
            usuarios.find((u) => u.id === a.responsavel_origem_id)?.username ||
            '';
          bVal =
            usuarios.find((u) => u.id === b.responsavel_origem_id)?.username ||
            '';
          break;
        case 'responsavel_destino_nome':
          aVal =
            usuarios.find((u) => u.id === a.responsavel_destino_id)?.username ||
            '';
          bVal =
            usuarios.find((u) => u.id === b.responsavel_destino_id)?.username ||
            '';
          break;
        case 'solicitante_nome': // 🆕 NOVO CAMPO
          aVal = usuarios.find((u) => u.id === a.solicitante_id)?.username || '';
          bVal = usuarios.find((u) => u.id === b.solicitante_id)?.username || '';
          break;
        case 'aprovador_nome':
          aVal = usuarios.find((u) => u.id === a.aprovado_por)?.username || '';
          bVal = usuarios.find((u) => u.id === b.aprovado_por)?.username || '';
          break;
        case 'status':
          aVal = a.status;
          bVal = b.status;
          break;
        case 'data_aprovacao': // 🆕 NOVO CAMPO
          aVal = a.data_aprovacao || '';
          bVal = b.data_aprovacao || '';
          break;
        case 'data_efetivacao': // 🆕 NOVO CAMPO
          aVal = a.data_efetivacao || '';
          bVal = b.data_efetivacao || '';
          break;
        default:
          aVal = a[ordenacao.campo as keyof TransferenciaComStatus];
          bVal = b[ordenacao.campo as keyof TransferenciaComStatus];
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
    transferencias,
    patrimonios,
    setores,
    usuarios,
    filtros,
    ordenacao,
    getTransferenciaStatus,
  ]);

  // ========================================
  // CONTEXT VALUE
  // ========================================

  const contextValue: TransferenciasContextData = {
    // Dados
    transferencias,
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
    transferenciasFiltradas,
    kpis,

    // Funções CRUD
    createTransferencia,
    deleteTransferencia,

    // Funções especiais
    aprovarTransferencia,
    rejeitarTransferencia,
    efetivarTransferencia,

    // Funções de verificação
    getTransferenciaStatus,
    podeAprovar,
    podeEfetivar,
    verificarTransferenciaPendente,

    // Atualização
    refreshData: async () => void (await Promise.all([carga.recarregar(), recarregarBens()])),
    atualizar: async () => void (await Promise.all([carga.atualizar(), bens.atualizar()])),
  };

  return (
    <TransferenciasContext.Provider value={contextValue}>
      {children}
    </TransferenciasContext.Provider>
  );
};

// ========================================
// HOOK CUSTOMIZADO
// ========================================

export const useTransferencias = () => {
  const context = useContext(TransferenciasContext);
  if (!context) {
    throw new Error(
      'useTransferencias deve ser usado dentro de TransferenciasProvider',
    );
  }
  return context;
};