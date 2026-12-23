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
    expect(responder('PUT', '/anexos/1', {}, 'simulado-admin').status).toBe(501);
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

  it('cria, edita e exclui sessões, com as recusas da API', () => {
    const como = (quem: string, caminho: string, corpo: unknown, metodo: string) =>
      responder(metodo, caminho, corpo, `simulado-${quem}`);
    const criar = (corpo: object, quem = 'gerente') => como(quem, '/inventarios/', corpo, 'POST');
    const nova = criar({ titulo: 'Sala nova', tipo: 'por_setor', filtro_setor_id: 2 });
    expect(nova).toMatchObject({
      status: 200,
      corpo: { status: 'em_andamento', data_fim: null, responsavel_id: 2 },
    });
    const { id } = nova.corpo as { id: number };
    const doSetor = (
      responder('GET', '/patrimonios/', null, 'simulado-admin').corpo as { setor_id: number }[]
    ).filter((b) => b.setor_id === 2);
    expect(itensDe(id)).toHaveLength(doSetor.length);
    expect(itensDe(id).every((i) => i.situacao === 'pendente')).toBe(true);

    expect(criar({ titulo: 'ab' }).status).toBe(422);
    expect(criar({ titulo: 'falha geral' }).status).toBe(500);
    expect(criar({ titulo: 'Sem setor', tipo: 'por_setor' }).status).toBe(400);
    expect(criar({ titulo: 'Sem poder' }, 'gestor').status).toBe(403);

    const caminho = `/inventarios/${id}`;
    expect(como('gerente', caminho, { titulo: 'Outra' }, 'PUT').corpo).toMatchObject({ titulo: 'Outra' });
    expect(como('gerente', caminho, null, 'DELETE').status).toBe(403);
    gravar(`${caminho}/cancelar`, {}, 'POST');
    expect(gravar(caminho, { titulo: 'Tarde' }).status).toBe(400);
    expect(gravar(caminho, null, 'DELETE').status).toBe(204);
    expect(itensDe(id)).toEqual([]);
    expect(gravar(caminho, null, 'DELETE').status).toBe(404);
  });

  it('rota desconhecida responde 404, nunca repassa', () => {
    expect(responder('GET', '/nao-existe', null, 'simulado-admin').status).toBe(404);
  });

  describe('transferências e baixas', () => {
    const como = (quem: string, caminho: string, corpo: unknown = {}, metodo = 'POST') =>
      responder(metodo, caminho, corpo, `simulado-${quem}`);
    const bem = (id: number) =>
      responder('GET', `/patrimonios/${id}`, null, 'simulado-admin').corpo as Record<string, unknown>;
    const motivo = 'Um motivo comprido';

    it('pede, aprova e efetiva uma transferência, e o bem muda', () => {
      const pedido = { patrimonio_id: 30, setor_destino_id: 1, responsavel_destino_id: 1, motivo };
      const destino = { setor_destino_id: 1, responsavel_destino_id: 1 };
      const antes = { ...bem(30) };
      const nova = como('admin', '/transferencias/', pedido);
      expect(nova).toMatchObject({
        status: 200,
        corpo: { ...destino, setor_origem_id: antes.setor_id, solicitante_id: 1, efetivada: false },
      });
      const { id } = nova.corpo as { id: number };
      expect(como('admin', '/transferencias/', pedido).status).toBe(400);
      expect(como('admin', `/transferencias/${id}/efetivar`).status).toBe(400);
      expect(como('admin', `/transferencias/${id}/aprovar`, { observacoes: 'ok' }).corpo).toMatchObject({
        aprovado_por: 1,
        observacoes: 'ok',
        efetivada: false,
      });
      expect(como('admin', `/transferencias/${id}/aprovar`)).toMatchObject({
        status: 400,
        corpo: { detail: 'Esta transferência já foi aprovada.' },
      });
      expect(como('admin', `/transferencias/${id}/efetivar`).corpo).toMatchObject({ efetivada: true });
      expect(bem(30)).toMatchObject({ setor_id: 1, responsavel_id: 1 });
      expect(como('gestor', `/transferencias/${id}`, null, 'DELETE').status).toBe(403);
      expect(como('admin', `/transferencias/${id}`, null, 'DELETE').status).toBe(204);
    });

    it('rejeitar exige motivo e não diz por quem, como a API', () => {
      const curto = como('admin', '/transferencias/5/rejeitar', { motivo_rejeicao: 'curto' });
      expect(curto.status).toBe(422);
      expect(Array.isArray((curto.corpo as { detail: unknown }).detail)).toBe(true);
      expect(como('admin', '/transferencias/5/rejeitar', { motivo_rejeicao: motivo }).corpo).toMatchObject({
        motivo_rejeicao: motivo,
        aprovado_por: null,
      });
      expect(como('admin', '/transferencias/5/rejeitar', { motivo_rejeicao: motivo }).status).toBe(400);
    });

    it('aprovar já efetivando', () => {
      const r = como('admin', '/transferencias/9/aprovar', { efetivar_automaticamente: true });
      expect(r.corpo).toMatchObject({ aprovado_por: 1, efetivada: true });
    });

    it('perfil sem permissão recebe 403', () => {
      expect(como('gerente', '/transferencias/1/aprovar').status).toBe(403);
      expect(como('gestor', '/transferencias/1/aprovar').status).toBe(403);
      expect(como('gestor', '/baixas/', { patrimonio_id: 31, tipo: 'perda', motivo }).status).toBe(403);
      expect(como('gerente', '/baixas/1/aprovar').status).toBe(403);
    });

    it('pede e decide baixas', () => {
      const nova = como('gerente', '/baixas/', { patrimonio_id: 31, tipo: 'perda', motivo });
      expect(nova).toMatchObject({ status: 200, corpo: { tipo: 'perda', aprovado_por: null } });
      const { id } = nova.corpo as { id: number };
      expect(como('admin', `/baixas/${id}/aprovar`).corpo).toMatchObject({ aprovado_por: 1 });
      expect(bem(31).status).toBe('baixado');
      expect(como('admin', `/baixas/${id}/rejeitar`, { motivo_rejeicao: motivo }).status).toBe(400);
      expect(como('admin', '/baixas/', { patrimonio_id: 31, tipo: 'perda', motivo }).status).toBe(400);
      expect(como('admin', '/baixas/1/rejeitar', { motivo_rejeicao: motivo }).corpo).toMatchObject({
        rejeitado_por: 1,
        motivo_rejeicao: motivo,
      });
    });

    it('o texto falha simula erro', () => {
      expect(como('admin', '/transferencias/1/aprovar', { observacoes: 'falha' }).status).toBe(500);
      expect(como('admin', '/transferencias/', { patrimonio_id: 32, motivo: 'falha simulada' }).status).toBe(500);
      expect(como('admin', '/baixas/4/rejeitar', { motivo_rejeicao: 'falha simulada' }).status).toBe(500);
    });
  });
});

describe('cadastros simulados', () => {
  const como = (quem: string) => (metodo: string, caminho: string, corpo: unknown = null) =>
    responder(metodo, caminho, corpo, `simulado-${quem}`);
  const admin = como('admin');
  type Linha = { id: number; nome: string };

  it.each(['categorias', 'setores'])('%s: cria, altera e exclui o que ninguém usa', (r) => {
    const novo = admin('POST', `/${r}/`, { nome: 'Novo' });
    expect(novo).toMatchObject({ status: 200, corpo: { nome: 'Novo', descricao: null } });
    const { id } = novo.corpo as Linha;
    expect(admin('POST', `/${r}/`, { nome: 'NOVO' }).status).toBe(400);
    expect(admin('PUT', `/${r}/${id}`, { nome: 'Outro' }).corpo).toMatchObject({ id, nome: 'Outro' });
    expect(admin('PUT', `/${r}/${id}`, { nome: 'falha' }).status).toBe(500);
    expect(como('gestor')('PUT', `/${r}/${id}`, { nome: 'x' }).status).toBe(403);
    expect(como('gerente')('DELETE', `/${r}/${id}`).status).toBe(204);
    expect(admin('DELETE', `/${r}/${id}`).status).toBe(404);
  });

  it('em uso não se exclui', () => {
    expect(admin('DELETE', '/setores/1').status).toBe(400);
    expect(admin('DELETE', '/categorias/1').status).toBe(400);
    expect((admin('GET', '/setores/').corpo as Linha[]).some((s) => s.id === 1)).toBe(true);

    const { id } = admin('POST', '/categorias/', { nome: 'Só no inventário' }).corpo as Linha;
    const dados = { titulo: 'Por categoria', tipo: 'por_categoria', filtro_categoria_id: id };
    expect(admin('POST', '/inventarios/', dados).status).toBeLessThan(300);
    expect(admin('DELETE', `/categorias/${id}`).status).toBe(400);
  });

  it('usuário: cria com setor e e-mail, altera, tira o setor e recusa repetido', () => {
    const dados = { username: 'novata', password: 'segredo', role_name: 'Gestor', setor_id: 2, email: 'novata@exemplo.com' };
    const novo = admin('POST', '/register', dados);
    expect(novo).toMatchObject({ status: 200, corpo: { username: 'novata', setor_id: 2, role: { name: 'Gestor' } } });
    const { id } = novo.corpo as Linha;
    expect(admin('GET', '/users/emails').corpo).toContainEqual({ user_id: id, email: 'novata@exemplo.com' });
    expect(como('gerente')('GET', '/users/emails').status).toBe(403);
    expect(admin('POST', '/register', { ...dados, email: null }).status).toBe(400);
    expect(admin('PUT', '/users/1', { email: 'novata@exemplo.com' }).status).toBe(400);
    expect(admin('PUT', '/users/1', { email: 'torto' }).status).toBe(422);
    expect(admin('PUT', `/users/${id}`, { setor_id: 0, email: null }).corpo).toMatchObject({ setor_id: null });
    expect(admin('GET', '/users/emails').corpo).not.toContainEqual({ user_id: id, email: 'novata@exemplo.com' });
    expect(como('gerente')('POST', '/register', dados).status).toBe(403);
    // A listagem geral não mostra e-mail.
    expect(JSON.stringify(admin('GET', '/users/').corpo)).not.toContain('email');
  });

  it('log: só administrador, do mais novo ao mais antigo, em páginas e com busca', () => {
    type Pagina = { total: number; logs: { id: number; acao: string }[] };
    const p = admin('GET', '/logs/?skip=10&limit=10').corpo as Pagina;
    expect(p.total).toBe(30);
    expect(p.logs.map((l) => l.id)).toEqual([20, 19, 18, 17, 16, 15, 14, 13, 12, 11]);
    const b = admin('GET', '/logs/?limit=50&busca=baixa').corpo as Pagina;
    expect(b.logs.length).toBe(b.total);
    expect(b.total).toBeLessThan(30);
    expect(b.total).toBeGreaterThan(0);
    const e = admin('GET', '/logs/?limit=50&busca=e-mail').corpo as Pagina;
    expect(e.total).toBeGreaterThan(0);
    expect(e.logs.every((l) => l.acao === 'alteracao_de_email')).toBe(true);
    expect(como('gerente')('GET', '/logs/').status).toBe(403);
  });
});
