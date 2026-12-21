import { describe, it, expect, beforeEach } from 'vitest';
import {
  URL_LOGIN_MICROSOFT,
  consumirNonceSso,
  mensagemDeErroSso,
  prepararLoginMicrosoft,
} from './sso';

/**
 * O nonce prova, na volta da Microsoft, que foi este navegador que clicou no
 * botão. Sem ele, um link com o ticket de outra pessoa entraria na conta dela
 * (login CSRF). Estes testes falham se o nonce deixar de ser de uso único.
 */
describe('nonce do login com Microsoft', () => {
  beforeEach(() => sessionStorage.clear());

  it('preparar grava o nonce e devolve a URL da API (sem /api/v1)', () => {
    expect(prepararLoginMicrosoft()).toBe(URL_LOGIN_MICROSOFT);
    expect(URL_LOGIN_MICROSOFT).toMatch(/[^/]\/auth\/microsoft$/);
    expect(URL_LOGIN_MICROSOFT).not.toMatch(/api\/v1/);
    expect(sessionStorage.getItem('sso_nonce')).not.toBeNull();
  });

  it('consumir vale uma vez só', () => {
    prepararLoginMicrosoft();
    expect(consumirNonceSso()).toBe(true);
    expect(consumirNonceSso()).toBe(false);
  });

  it('sem ter clicado no botão, não há nonce', () => {
    expect(consumirNonceSso()).toBe(false);
  });
});

describe('mensagemDeErroSso', () => {
  it('sem código, sem mensagem', () => {
    expect(mensagemDeErroSso(null)).toBeNull();
    expect(mensagemDeErroSso('')).toBeNull();
  });

  it('códigos conhecidos têm mensagem própria', () => {
    expect(mensagemDeErroSso('usuario_nao_encontrado')).toMatch(/não tem acesso ao ControlHS/);
    expect(mensagemDeErroSso('cancelado')).toBe('Login com Microsoft cancelado.');
  });

  it('código desconhecido cai na genérica', () => {
    for (const codigo of ['state_invalido', 'falha_microsoft', 'sso_desligado', 'qualquer']) {
      expect(mensagemDeErroSso(codigo)).toMatch(/Não foi possível entrar com a Microsoft/);
    }
  });
});
