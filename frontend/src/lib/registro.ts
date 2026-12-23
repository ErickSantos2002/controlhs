import { createLog } from '../services/controlapi';

/**
 * Anota no log uma ação que já foi gravada. Falhar aqui não desfaz a gravação:
 * se o erro subisse, a tela diria "não foi possível" e a pessoa faria de novo.
 */
export async function registrarNoLog(dados: Parameters<typeof createLog>[0]): Promise<void> {
  try {
    await createLog(dados);
  } catch (err) {
    console.error('Ação gravada, mas sem registro no log:', err);
  }
}
