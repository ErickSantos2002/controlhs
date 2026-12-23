import { describe, expect, it } from 'vitest';
import { nomeDaAcao, nomeDaEntidade } from './logs';

describe('nomes do log', () => {
  it('traduz o que está gravado em código e deixa o resto como veio', () => {
    expect(nomeDaAcao('alteracao_de_email')).toBe('Alteração de e-mail');
    expect(nomeDaAcao('criar_transferencia')).toBe('Solicitação de Transferência');
    expect(nomeDaAcao('Upload de Anexo')).toBe('Upload de Anexo');
    expect(nomeDaEntidade('users')).toBe('Usuário');
    expect(nomeDaEntidade('itens_inventario')).toBe('Item de inventário');
    expect(nomeDaEntidade('transferencia')).toBe('Transferência');
    expect(nomeDaEntidade('algo_novo')).toBe('algo_novo');
    expect(nomeDaEntidade('constructor')).toBe('constructor');
  });
});
