import { describe, it, expect } from 'vitest';
import { responder } from './servidor';

describe('API simulada', () => {
  it('entra e devolve o perfil', () => {
    expect(
      responder('POST', '/login', { username: 'gestor', password: 'x' }, null),
    ).toEqual({
      status: 200,
      corpo: { access_token: 'simulado-gestor', token_type: 'bearer' },
    });
    const me = responder('GET', '/me', null, 'simulado-gestor');
    expect(me.corpo).toMatchObject({ username: 'gestor', role: { name: 'Gestor' } });
  });

  it('recusa senha errada e chamada sem token', () => {
    expect(
      responder('POST', '/login', { username: 'gestor', password: 'errada' }, null).status,
    ).toBe(401);
    expect(responder('GET', '/patrimonios/', null, null).status).toBe(401);
    expect(responder('GET', '/patrimonios/', null, 'token-qualquer').status).toBe(401);
  });

  it.each([
    '/patrimonios/',
    '/categorias/',
    '/setores/',
    '/users/',
    '/transferencias/',
    '/baixas/',
    '/inventarios/',
    '/inventarios/1/itens',
    '/anexos/',
  ])('%s devolve lista com itens', (rota) => {
    const r = responder('GET', rota, null, 'simulado-admin');
    expect(r.status).toBe(200);
    expect((r.corpo as unknown[]).length).toBeGreaterThan(0);
  });

  it('escrita não finge que gravou', () => {
    expect(responder('POST', '/patrimonios/', {}, 'simulado-admin').status).toBe(501);
  });

  it('rota desconhecida responde 404, nunca repassa', () => {
    expect(responder('GET', '/nao-existe', null, 'simulado-admin').status).toBe(404);
  });
});
