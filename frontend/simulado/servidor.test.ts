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
    expect(responder('POST', '/categorias/', {}, 'simulado-admin').status).toBe(501);
  });

  it('grava bens em memória, com ID de quatro dígitos', () => {
    const novo = gravar('/patrimonios/', { nome: 'Novo' }, 'POST');
    expect(novo).toMatchObject({ status: 200, corpo: { id: '0041', nome: 'Novo', status: 'ativo' } });
    expect(gravar('/patrimonios/41', { nome: 'Outro' }).corpo).toMatchObject({ id: '0041', nome: 'Outro' });
    expect(gravar('/patrimonios/41', { nome: 'falha' }).status).toBe(500);
    expect(gravar('/patrimonios/41', null, 'DELETE').status).toBe(204);
    expect(responder('GET', '/patrimonios/41', null, 'simulado-admin').status).toBe(404);
  });

  it('como a API, não exclui bem com transferência', () => {
    expect(gravar('/patrimonios/1', null, 'DELETE').status).toBe(500);
    expect(responder('GET', '/patrimonios/1', null, 'simulado-admin').status).toBe(200);
  });

  type Item = { id: number; situacao: string; observacoes: string | null };
  const gravar = (caminho: string, corpo: unknown, metodo = 'PUT') =>
    responder(metodo, caminho, corpo, 'simulado-admin');
  const itensDe = (id: number) =>
    responder('GET', `/inventarios/${id}/itens`, null, 'simulado-admin').corpo as Item[];

  it('grava a conferência em memória, preservando o que não veio', () => {
    const alvo = { ...itensDe(1).find((i) => i.situacao === 'divergencia')! };
    const r = gravar(`/inventarios/1/itens/${alvo.id}`, { situacao: 'conferido' });
    expect(r.status).toBe(200);
    expect(r.corpo).toMatchObject({
      situacao: 'conferido',
      observacoes: alvo.observacoes,
      conferido_por: 1,
    });
    expect(itensDe(1).find((i) => i.id === alvo.id)!.situacao).toBe('conferido');
  });

  it('grava e apaga anexos em memória, e entrega um arquivo', () => {
    const lista = (busca: string) =>
      (responder('GET', `/anexos/${busca}`, null, 'simulado-admin').corpo as { id: number }[]).map((a) => a.id);
    const file = new File(['x'], 'foto.png');
    const novo = gravar('/anexos/', { file, tipo: 'foto', baixa_id: '2' }, 'POST');
    expect(novo).toMatchObject({
      status: 200,
      corpo: { tipo: 'foto', baixa_id: 2, patrimonio_id: null, enviado_por: 1 },
    });
    const { id } = novo.corpo as { id: number };
    expect(lista('?baixa_id=2')).toEqual([id]);
    expect(lista('?patrimonio_id=2')).toEqual([2]);
    expect(responder('GET', `/anexos/${id}/download`, null, 'simulado-admin').status).toBe(200);
    expect(gravar('/anexos/', { file, tipo: 'foto', descricao: 'falha' }, 'POST').status).toBe(500);
    expect(gravar(`/anexos/${id}`, null, 'DELETE').status).toBe(204);
    expect(lista('?baixa_id=2')).toEqual([]);
  });

  it('sessão fechada recusa a conferência', () => {
    const item = itensDe(2)[0];
    expect(gravar(`/inventarios/2/itens/${item.id}`, { situacao: 'conferido' }).status).toBe(400);
    expect(gravar('/inventarios/2/finalizar', {}, 'POST').status).toBe(400);
  });

  it('item de outra sessão não existe, e a observação "falha" falha', () => {
    expect(gravar(`/inventarios/1/itens/${itensDe(2)[0].id}`, {}).status).toBe(404);
    expect(gravar(`/inventarios/1/itens/${itensDe(1)[0].id}`, { observacoes: 'falha' }).status).toBe(500);
  });

  it('finalizar fecha a sessão', () => {
    expect(gravar('/inventarios/1/finalizar', {}, 'POST').corpo).toMatchObject({ status: 'concluido' });
    expect(gravar('/inventarios/1/cancelar', {}, 'POST').status).toBe(400);
  });

  it('rota desconhecida responde 404, nunca repassa', () => {
    expect(responder('GET', '/nao-existe', null, 'simulado-admin').status).toBe(404);
  });
});
