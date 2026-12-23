import { describe, expect, it } from 'vitest';
import { nomeDaAcao, nomeDaEntidade, termoDaBusca } from './logs';

describe('nomes do log', () => {
  it('traduz o que a API grava em código e deixa o resto como veio', () => {
    expect(nomeDaAcao('alteracao_de_email')).toBe('Alteração de e-mail');
    expect(nomeDaAcao('Upload de Anexo')).toBe('Upload de Anexo');
    expect(nomeDaEntidade('users')).toBe('Usuário');
    expect(nomeDaEntidade('itens_inventario')).toBe('Item de inventário');
    expect(nomeDaEntidade('patrimonios')).toBe('Patrimônio');
    expect(nomeDaEntidade('algo_novo')).toBe('algo_novo');
    expect(nomeDaEntidade('constructor')).toBe('constructor');
  });

  it.each([
    ['Usuário', 'users'],
    [' usuario ', 'users'],
    ['Alteração de e-mail', 'alteracao_de_email'],
    ['item de inventário', 'itens_inventario'],
    // Esta já se acha na própria ação: trocar esconderia os itens do inventário.
    ['Inventário', 'Inventário'],
    ['ana', 'ana'],
    ['', ''],
  ])('busca %j vira %j', (texto, termo) => expect(termoDaBusca(texto)).toBe(termo));
});
