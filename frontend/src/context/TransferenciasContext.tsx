import React, { createContext, useCallback, useContext } from 'react';
import { useCarga } from '../hooks/useCarga';
import { usePatrimonios } from './PatrimoniosContext';
import {
  listTransferencias,
  createTransferencia as apiCreateTransferencia,
  deleteTransferencia as apiDeleteTransferencia,
  aprovarTransferencia as apiAprovarTransferencia,
  rejeitarTransferencia as apiRejeitarTransferencia,
  efetivarTransferencia as apiEfetivarTransferencia,
} from '../services/controlapi';
import { Recusa } from '../lib/erros';
import { registrarNoLog } from '../lib/registro';
import type {
  Transferencia,
  TransferenciaCreate,
  TransferenciasContextData,
} from '../types/transferencias.types';
import { calcularStatusTransferencia } from '../types/transferencias.types';

// ========================================
// CONTEXT & PROVIDER
// ========================================

const TransferenciasContext = createContext<
  TransferenciasContextData | undefined
>(undefined);

const VAZIO: Transferencia[] = [];
const buscar = async (): Promise<Transferencia[]> => (await listTransferencias()) || [];

export const TransferenciasProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  // ========================================
  // ESTADOS PRINCIPAIS
  // ========================================

  const { dados: transferencias, aplicar, ...carga } = useCarga(buscar, VAZIO);

  // Os cadastros vêm de Patrimônios; aqui só servem às permissões e à recarga.
  const bens = usePatrimonios();
  const { usuarios, refreshData: recarregarBens } = bens;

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
      const status = calcularStatusTransferencia(transferencia);

      // Só pode efetivar se estiver aprovada (não concluída)
      if (status !== 'aprovada') return false;

      return ['administrador', 'gestor'].includes(role);
    },
    [getUserInfo],
  );

  const verificarTransferenciaPendente = useCallback(
    (patrimonio_id: number): boolean => {
      return transferencias.some((t) => {
        const status = calcularStatusTransferencia(t);
        return t.patrimonio_id === patrimonio_id && status === 'pendente';
      });
    },
    [transferencias],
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
      const nova: Transferencia = await apiAprovarTransferencia(id, {
        observacoes,
        efetivar_automaticamente: efetivarAutomaticamente,
      });
      trocar(nova);
      // A API aceita aprovar uma já rejeitada, que continua rejeitada.
      if (calcularStatusTransferencia(nova) === 'rejeitada')
        throw new Recusa('Esta transferência já foi rejeitada.');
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

  const contextValue: TransferenciasContextData = {
    // Dados
    transferencias,

    // Estados
    loading: carga.carregando || bens.loading,
    atualizando: carga.atualizando || bens.atualizando,
    error: carga.erro ?? bens.error,

    // Funções CRUD
    createTransferencia,
    deleteTransferencia,

    // Funções especiais
    aprovarTransferencia,
    rejeitarTransferencia,
    efetivarTransferencia,

    // Funções de verificação
    podeAprovar,
    podeEfetivar,
    verificarTransferenciaPendente,

    // Atualização
    refreshData,
    atualizar,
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