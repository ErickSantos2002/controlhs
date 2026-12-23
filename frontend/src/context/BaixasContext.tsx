import React, { createContext, useCallback, useContext } from 'react';
import { useCarga } from '../hooks/useCarga';
import { usePatrimonios } from './PatrimoniosContext';
import {
  listBaixas,
  createBaixa as apiCreateBaixa,
  aprovarBaixa as apiAprovarBaixa,
  rejeitarBaixa as apiRejeitarBaixa,
} from '../services/controlapi';
import { registrarNoLog } from '../lib/registro';
import type { Baixa, BaixaCreate, BaixasContextData } from '../types/baixas.types';

// ========================================
// CONTEXT & PROVIDER
// ========================================

const BaixasContext = createContext<BaixasContextData | undefined>(undefined);

const VAZIO: Baixa[] = [];
const buscar = async (): Promise<Baixa[]> => (await listBaixas()) || [];

export const BaixasProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  // ========================================
  // ESTADOS PRINCIPAIS
  // ========================================

  const { dados: baixas, aplicar, ...carga } = useCarga(buscar, VAZIO);

  // Aprovar uma baixa muda o bem, que vem de Patrimônios.
  const bens = usePatrimonios();
  const { refreshData: recarregarBens } = bens;

  // ========================================
  // VERIFICAÇÕES DE PERMISSÃO
  // ========================================

  // A mesma regra da API.
  const podeAprovar = useCallback(
    (): boolean => localStorage.getItem('role')?.toLowerCase() === 'administrador',
    [],
  );

  // ========================================
  // GRAVAÇÕES
  // ========================================

  // Falha sobe para quem chamou, que a mostra perto do que a pessoa fez.

  const createBaixa = useCallback(
    async (data: BaixaCreate): Promise<void> => {
      const nova: Baixa = await apiCreateBaixa(data);
      aplicar((lista) => [...lista, nova]);
      await registrarNoLog({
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
      await registrarNoLog({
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
      await registrarNoLog({
        acao: 'rejeitar_baixa',
        entidade: 'baixa',
        entidade_id: id,
        detalhes: { patrimonio_id: rejeitada.patrimonio_id, motivo_rejeicao: motivo },
      });
    },
    [trocar],
  );

  // Estáveis: as telas chamam `atualizar` num efeito ao entrar.
  const { recarregar: recarregarLista, atualizar: atualizarLista } = carga;
  const { atualizar: atualizarBens } = bens;
  const refreshData = useCallback(
    async () => void (await Promise.all([recarregarLista(), recarregarBens()])),
    [recarregarLista, recarregarBens],
  );
  const atualizar = useCallback(
    async () => void (await Promise.all([atualizarLista(), atualizarBens()])),
    [atualizarLista, atualizarBens],
  );

  // ========================================
  // CONTEXT VALUE
  // ========================================

  const contextValue: BaixasContextData = {
    // Dados
    baixas,

    // Estados
    loading: carga.carregando || bens.loading,
    atualizando: carga.atualizando || bens.atualizando,
    error: carga.erro ?? bens.error,

    // Funções CRUD
    createBaixa,

    // Funções especiais
    aprovarBaixa,
    rejeitarBaixa,

    // Funções de verificação
    podeAprovar,

    // Atualização
    refreshData,
    atualizar,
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
