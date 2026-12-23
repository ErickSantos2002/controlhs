import type { Plugin } from 'vite';
import * as dados from './dados';
import { normalizar } from '../src/lib/filtros';
import { nomeDaAcao, nomeDaEntidade } from '../src/lib/logs';

/**
 * API de mentira, só para o servidor local (`npm run dev:simulado`).
 *
 * Existe porque o `npm run dev` fala com a API de PRODUÇÃO. Aqui nada sai do
 * computador: o que não está previsto responde 404 e escrita responde 501. A
 * exceção são os inventários, a conferência deles, os bens, os anexos, as transferências,
 * as baixas e os cadastros, que gravam em memória até reiniciar.
 */

export interface Resposta {
  status: number;
  corpo: unknown;
}

const ok = (corpo: unknown): Resposta => ({ status: 200, corpo });
const erro = (status: number, detail: string): Resposta => ({ status, corpo: { detail } });

const LISTAS: Record<string, { id: number | string }[]> = {
  patrimonios: dados.patrimonios,
  categorias: dados.categorias,
  setores: dados.setores,
  users: dados.usuarios,
  transferencias: dados.transferencias,
  baixas: dados.baixas,
  inventarios: dados.inventarios,
  anexos: dados.anexos,
};

const PREFIXO = 'simulado-';

function estatisticas(inventarioId: number) {
  const itens = dados.itensDeInventario.filter((i) => i.inventario_id === inventarioId);
  const conta = (s: string) => itens.filter((i) => i.situacao === s).length;
  return {
    total_itens: itens.length,
    encontrados: conta('encontrado'),
    nao_encontrados: conta('nao_encontrado'),
    divergencias: conta('divergencia'),
    conferidos: conta('conferido'),
    pendentes: conta('pendente'),
  };
}

/** Conferir, finalizar e cancelar, com as mesmas recusas da API. */
function gravarConferencia(
  metodo: string,
  [, id, sub, itemId]: string[],
  corpo: unknown,
  usuarioId: number,
): Resposta | null {
  const inventario = dados.inventarios.find((i) => i.id === Number(id));
  const fecha = metodo === 'POST' && (sub === 'finalizar' || sub === 'cancelar');
  const confere = metodo === 'PUT' && sub === 'itens' && itemId;
  if (!fecha && !confere) return null;
  if (!inventario) return erro(404, 'Inventário não encontrado');

  const item = dados.itensDeInventario.find(
    (i) => i.id === Number(itemId) && i.inventario_id === inventario.id,
  );
  if (confere && !item) return erro(404, 'Item não encontrado neste inventário');
  if (inventario.status !== 'em_andamento')
    return erro(400, 'Só é possível alterar inventários em andamento');

  const agora = new Date().toISOString();
  if (!item) {
    const status = sub === 'finalizar' ? 'concluido' : 'cancelado';
    return ok(Object.assign(inventario, { status, data_fim: agora }));
  }
  const { situacao, observacoes } = (corpo ?? {}) as Partial<typeof item>;
  // Para ver a tela lidando com o erro: grave a observação "falha".
  if (observacoes === 'falha') return erro(500, 'Erro simulado');
  if (situacao !== undefined) item.situacao = situacao;
  if (observacoes !== undefined) item.observacoes = observacoes;
  return ok(Object.assign(item, { conferido_por: usuarioId, data_conferencia: agora }));
}

/** Criar, alterar e excluir sessão. O título que começa com "falha" simula erro. */
function gravarInventario(
  metodo: string,
  [, id, sub]: string[],
  corpo: unknown,
  { id: quem, role }: Usuario,
): Resposta | null {
  if (sub || !['POST', 'PUT', 'DELETE'].includes(metodo) || (metodo === 'POST') !== !id) return null;
  if (role.name !== 'Administrador' && (metodo === 'DELETE' || role.name !== 'Gerente'))
    return erro(403, 'Sem permissão.');

  type Sessao = (typeof dados.inventarios)[number];
  const c = (corpo ?? {}) as Partial<Sessao>;
  const agora = new Date().toISOString();
  if (c.titulo?.startsWith('falha')) return erro(500, 'Erro simulado');
  if (metodo === 'POST' || c.titulo !== undefined) {
    const tamanho = c.titulo?.length ?? 0;
    if (tamanho < 3 || tamanho > 200)
      return { status: 422, corpo: { detail: [{ loc: ['body', 'titulo'], msg: 'tamanho' }] } };
  }

  if (metodo === 'POST') {
    const tipo = c.tipo ?? 'geral';
    if (tipo === 'por_setor' && !c.filtro_setor_id) return erro(400, 'Setor é obrigatório');
    if (tipo === 'por_categoria' && !c.filtro_categoria_id)
      return erro(400, 'Categoria é obrigatória');
    const nova: Sessao = {
      id: Math.max(0, ...dados.inventarios.map((i) => i.id)) + 1,
      titulo: c.titulo!,
      descricao: c.descricao ?? null,
      tipo,
      filtro_setor_id: c.filtro_setor_id ?? null,
      filtro_categoria_id: c.filtro_categoria_id ?? null,
      status: 'em_andamento',
      responsavel_id: c.responsavel_id ?? quem,
      data_inicio: agora,
      data_fim: null,
      criado_em: agora,
      atualizado_em: agora,
    };
    dados.inventarios.push(nova);
    dados.patrimonios
      .filter(
        (b) =>
          tipo === 'geral' ||
          (tipo === 'por_setor'
            ? b.setor_id === nova.filtro_setor_id
            : b.categoria_id === nova.filtro_categoria_id),
      )
      .forEach((b, i) =>
        dados.itensDeInventario.push({
          id: nova.id * 1000 + i,
          inventario_id: nova.id,
          patrimonio_id: Number(b.id),
          situacao: 'pendente',
          observacoes: null,
          conferido_por: null,
          data_conferencia: null,
          criado_em: agora,
          atualizado_em: agora,
          patrimonio: {
            id: Number(b.id),
            nome: b.nome,
            numero_serie: b.numero_serie,
            descricao: b.descricao,
          },
        }),
      );
    return ok(nova);
  }

  const sessao = dados.inventarios.find((i) => i.id === Number(id));
  if (!sessao) return erro(404, 'Inventário não encontrado');
  if (metodo === 'PUT') {
    if (sessao.status !== 'em_andamento')
      return erro(400, `Não é possível atualizar inventário com status '${sessao.status}'`);
    return ok(Object.assign(sessao, c, { atualizado_em: agora }));
  }
  apagar(dados.itensDeInventario, (i) => i.inventario_id === sessao.id);
  apagar(dados.inventarios, (i) => i === sessao);
  return { status: 204, corpo: null };
}

/** Apaga da lista, no lugar: as listas são compartilhadas. */
function apagar<T>(lista: T[], sai: (item: T) => boolean) {
  for (let i = lista.length - 1; i >= 0; i--) if (sai(lista[i])) lista.splice(i, 1);
}

/** Criar, alterar e excluir bem. O nome "falha" simula erro. */
function gravarBem(metodo: string, id: string | undefined, corpo: unknown): Resposta | null {
  const dadosDoBem = (corpo ?? {}) as Partial<(typeof dados.patrimonios)[number]>;
  const agora = new Date().toISOString();
  if (dadosDoBem.nome === 'falha') return erro(500, 'Erro simulado');

  if (metodo === 'POST' && !id) {
    const proximo = Math.max(0, ...dados.patrimonios.map((b) => Number(b.id))) + 1;
    const novo = {
      ...{ descricao: null, numero_serie: null, status: 'ativo', criado_em: agora },
      ...dadosDoBem,
      id: String(proximo).padStart(4, '0'),
      atualizado_em: agora,
    } as (typeof dados.patrimonios)[number];
    dados.patrimonios.push(novo);
    return ok(novo);
  }

  const bem = dados.patrimonios.find((b) => Number(b.id) === Number(id));
  if (!bem) return erro(404, 'Patrimônio não encontrado');
  if (metodo === 'PUT') return ok(Object.assign(bem, dadosDoBem, { id: bem.id, atualizado_em: agora }));
  if (metodo !== 'DELETE') return null;

  const doBem = (i: { patrimonio_id: number | null }) => i.patrimonio_id === Number(id);
  // A API de verdade esbarra na chave estrangeira e responde 500.
  if (dados.transferencias.some(doBem)) return erro(500, 'Internal Server Error');
  apagar(dados.baixas, doBem);
  apagar(dados.anexos, doBem);
  apagar(dados.itensDeInventario, doBem);
  apagar(dados.patrimonios, (b) => b === bem);
  return { status: 204, corpo: null };
}

/** Enviar e excluir anexo. A descrição "falha" simula erro. */
function gravarAnexo(
  metodo: string,
  id: string | undefined,
  corpo: unknown,
  usuarioId: number,
): Resposta | null {
  if (metodo === 'POST' && !id) {
    const { file, tipo, descricao, patrimonio_id, baixa_id } = (corpo ?? {}) as {
      file?: File;
    } & Record<string, string | undefined>;
    if (descricao === 'falha') return erro(500, 'Erro simulado');
    if (!file || !tipo) return erro(422, 'Falta o arquivo ou o tipo');
    const novo = {
      id: Math.max(0, ...dados.anexos.map((a) => a.id)) + 1,
      patrimonio_id: Number(patrimonio_id) || null,
      baixa_id: Number(baixa_id) || null,
      tipo,
      caminho_arquivo: `uploads/anexos/${file.name}`,
      descricao: descricao ?? null,
      enviado_por: usuarioId,
      criado_em: new Date().toISOString(),
    };
    dados.anexos.push(novo);
    return ok(novo);
  }
  if (metodo !== 'DELETE') return null;
  if (!dados.anexos.some((a) => a.id === Number(id))) return erro(404, 'Anexo não encontrado');
  apagar(dados.anexos, (a) => a.id === Number(id));
  return { status: 204, corpo: null };
}

type Usuario = (typeof dados.usuarios)[number];

/** Motivo ou observação que começa com "falha" simula erro. */
const pediuFalha = (...textos: (string | null | undefined)[]) =>
  textos.some((t) => t?.trim().toLowerCase().startsWith('falha'));

const motivoCurto = (): Resposta => ({
  status: 422,
  corpo: { detail: [{ loc: ['body', 'motivo_rejeicao'], msg: 'String should have at least 10 characters' }] },
});
const proximoId = (lista: { id: number }[]) => Math.max(0, ...lista.map((i) => i.id)) + 1;
const bemDe = (id: unknown) => dados.patrimonios.find((b) => Number(b.id) === Number(id));

/** Pedir, aprovar, rejeitar, efetivar e excluir, com as recusas da API. */
function gravarTransferencia(
  metodo: string,
  [, id, acao]: string[],
  corpo: unknown,
  { id: quem, role, setor_id }: Usuario,
): Resposta | null {
  type T = (typeof dados.transferencias)[number];
  const c = (corpo ?? {}) as Partial<T> & { efetivar_automaticamente?: boolean };
  if (pediuFalha(c.motivo, c.observacoes, c.motivo_rejeicao)) return erro(500, 'Erro simulado');
  const agora = new Date().toISOString();
  const decide = ['Administrador', 'Gestor'].includes(role.name);

  if (metodo === 'POST' && !id) {
    const bem = bemDe(c.patrimonio_id);
    if (!bem) return erro(404, 'Patrimônio não encontrado.');
    if (!decide && bem.responsavel_id !== quem)
      return erro(403, 'Você só pode solicitar transferência de patrimônios pelos quais é responsável.');
    const muda = (destino: number | null | undefined, atual: number) => !!destino && destino !== atual;
    if (!muda(c.setor_destino_id, bem.setor_id) && !muda(c.responsavel_destino_id, bem.responsavel_id))
      return erro(400, 'Pelo menos o setor ou o responsável deve ser diferente do atual.');
    const pendente = dados.transferencias.find(
      (t) => t.patrimonio_id === Number(bem.id) && !t.aprovado_por && !t.motivo_rejeicao,
    );
    if (pendente)
      return erro(400, `Já existe uma transferência pendente (#${pendente.id}) para este patrimônio.`);
    const nova = {
      id: proximoId(dados.transferencias),
      patrimonio_id: Number(bem.id),
      setor_origem_id: c.setor_origem_id ?? bem.setor_id,
      setor_destino_id: c.setor_destino_id ?? null,
      responsavel_origem_id: c.responsavel_origem_id ?? bem.responsavel_id,
      responsavel_destino_id: c.responsavel_destino_id ?? null,
      motivo: c.motivo ?? null,
      solicitante_id: quem,
      efetivada: false,
      motivo_rejeicao: null,
      observacoes: null,
      aprovado_por: null,
      data_aprovacao: null,
      data_efetivacao: null,
      data_transferencia: agora,
      criado_em: agora,
      atualizado_em: agora,
    } as unknown as T;
    dados.transferencias.push(nova);
    return ok(nova);
  }

  if (metodo === 'DELETE' && role.name !== 'Administrador') return erro(403, 'Sem permissão.');
  const t = dados.transferencias.find((i) => i.id === Number(id));
  if (!t) return erro(404, 'Transferência não encontrada.');
  if (metodo === 'DELETE') {
    apagar(dados.transferencias, (i) => i === t);
    return { status: 204, corpo: null };
  }
  if (metodo !== 'POST') return null;

  const doSetor = role.name !== 'Gestor' || [t.setor_origem_id, t.setor_destino_id].some((s) => s === setor_id);
  const semPermissao = !decide || (acao !== 'efetivar' && !doSetor);

  if (acao === 'aprovar') {
    if (t.aprovado_por) return erro(400, 'Esta transferência já foi aprovada.');
    if (semPermissao) return erro(403, 'Você só pode aprovar transferências relacionadas ao seu setor.');
    Object.assign(t, {
      aprovado_por: quem,
      data_aprovacao: agora,
      observacoes: c.observacoes ?? null,
      atualizado_em: agora,
    });
    if (!c.efetivar_automaticamente) return ok(t);
  } else if (acao === 'rejeitar') {
    if ((c.motivo_rejeicao ?? '').length < 10) return motivoCurto();
    if (t.aprovado_por || t.motivo_rejeicao) return erro(400, 'Esta transferência já foi processada.');
    if (semPermissao) return erro(403, 'Você só pode rejeitar transferências relacionadas ao seu setor.');
    // Como a API: não guarda quem rejeitou.
    return ok(
      Object.assign(t, {
        motivo_rejeicao: c.motivo_rejeicao,
        data_aprovacao: agora,
        atualizado_em: agora,
      }),
    );
  } else if (acao !== 'efetivar') return null;

  if (t.motivo_rejeicao) return erro(400, 'Transferências rejeitadas não podem ser efetivadas.');
  if (!t.aprovado_por) return erro(400, 'Apenas transferências aprovadas podem ser efetivadas.');
  if (t.efetivada) return erro(400, 'Esta transferência já foi efetivada.');
  if (semPermissao) return erro(403, 'Apenas gestores e administradores podem efetivar transferências.');
  const bem = bemDe(t.patrimonio_id);
  if (!bem) return erro(404, 'Patrimônio não encontrado.');
  if (t.setor_destino_id) bem.setor_id = t.setor_destino_id;
  if (t.responsavel_destino_id) bem.responsavel_id = t.responsavel_destino_id;
  return ok(Object.assign(t, { efetivada: true, data_efetivacao: agora, atualizado_em: agora }));
}

/** Pedir, aprovar e rejeitar baixa, com as recusas da API. */
function gravarBaixa(
  metodo: string,
  [, id, acao]: string[],
  corpo: unknown,
  { id: quem, role }: Usuario,
): Resposta | null {
  type B = (typeof dados.baixas)[number];
  const c = (corpo ?? {}) as Partial<B>;
  if (metodo !== 'POST') return null;
  if (pediuFalha(c.motivo, c.observacoes, c.motivo_rejeicao)) return erro(500, 'Erro simulado');
  const agora = new Date().toISOString();

  if (!id) {
    if (!['Administrador', 'Gerente'].includes(role.name)) return erro(403, 'Sem permissão.');
    const bem = bemDe(c.patrimonio_id);
    if (!bem) return erro(404, 'Patrimônio não encontrado.');
    if (bem.status === 'baixado') return erro(400, 'Este patrimônio já foi baixado.');
    const nova = {
      id: proximoId(dados.baixas),
      patrimonio_id: Number(bem.id),
      tipo: c.tipo,
      motivo: c.motivo ?? null,
      data_baixa: agora,
      aprovado_por: null,
      data_aprovacao: null,
      observacoes: null,
      rejeitado_por: null,
      data_rejeicao: null,
      motivo_rejeicao: null,
      criado_em: agora,
      atualizado_em: agora,
    } as unknown as B;
    dados.baixas.push(nova);
    return ok(nova);
  }

  if (acao !== 'aprovar' && acao !== 'rejeitar') return null;
  if (role.name !== 'Administrador')
    return erro(403, `Apenas administradores podem ${acao} baixas.`);
  const b = dados.baixas.find((i) => i.id === Number(id));
  if (!b) return erro(404, 'Baixa não encontrada.');
  if (b.aprovado_por) return erro(400, 'Esta baixa já foi aprovada.');
  if (b.rejeitado_por) return erro(400, 'Esta baixa já foi rejeitada.');
  if (acao === 'rejeitar')
    return ok(
      Object.assign(b, {
        rejeitado_por: quem,
        data_rejeicao: agora,
        motivo_rejeicao: c.motivo_rejeicao,
        atualizado_em: agora,
      }),
    );
  const bem = bemDe(b.patrimonio_id);
  if (bem) bem.status = 'baixado';
  return ok(
    Object.assign(b, {
      aprovado_por: quem,
      data_aprovacao: agora,
      observacoes: c.observacoes ?? null,
      atualizado_em: agora,
    }),
  );
}

/** Criar, alterar e excluir categoria ou setor, com as recusas da API. */
function gravarCadastro(
  metodo: string,
  [recurso, id]: string[],
  corpo: unknown,
  { role }: Usuario,
): Resposta | null {
  const c = (corpo ?? {}) as { nome?: string; descricao?: string | null };
  if (!['Administrador', 'Gerente'].includes(role.name)) return erro(403, 'Sem permissão.');
  if (pediuFalha(c.nome)) return erro(500, 'Erro simulado');
  const setor = recurso === 'setores';
  const lista = setor ? dados.setores : dados.categorias;
  const agora = new Date().toISOString();

  if (metodo === 'POST' && !id) {
    if (!c.nome) return erro(422, 'Falta o nome');
    if (lista.some((x) => x.nome.toLowerCase() === c.nome!.toLowerCase()))
      return erro(400, setor ? 'Setor já cadastrado.' : 'Categoria já cadastrada.');
    const novo = {
      id: proximoId(lista),
      nome: c.nome,
      descricao: c.descricao ?? null,
      criado_em: agora,
      atualizado_em: agora,
    };
    lista.push(novo);
    return ok(novo);
  }

  const item = lista.find((x) => x.id === Number(id));
  if (!item) return erro(404, setor ? 'Setor não encontrado.' : 'Categoria não encontrada.');
  if (metodo === 'PUT') return ok(Object.assign(item, c, { atualizado_em: agora }));
  if (metodo !== 'DELETE') return null;

  if (
    !setor &&
    (dados.patrimonios.some((b) => b.categoria_id === item.id) ||
      dados.inventarios.some((i) => i.filtro_categoria_id === item.id))
  )
    return erro(400, 'Não é possível excluir: há bens ou inventários ligados a esta categoria.');
  const usa =
    dados.patrimonios.some((b) => b.setor_id === item.id) ||
    dados.usuarios.some((u) => u.setor_id === item.id) ||
    dados.transferencias.some((t) => [t.setor_origem_id, t.setor_destino_id].includes(item.id)) ||
    dados.inventarios.some((i) => i.filtro_setor_id === item.id);
  if (setor && usa)
    return erro(
      400,
      'Não é possível excluir: há bens, pessoas, transferências ou inventários ligados a este setor.',
    );
  apagar(lista, (x) => x === item);
  return { status: 204, corpo: null };
}

/** Criar usuário (`/register`) e alterar (`/users/{id}`), com as recusas da API. */
function gravarUsuario(
  metodo: string,
  [recurso, id]: string[],
  corpo: unknown,
  { role }: Usuario,
): Resposta | null {
  const cria = recurso === 'register' && metodo === 'POST';
  if (!cria && !(recurso === 'users' && metodo === 'PUT' && id)) return null;
  if (role.name !== 'Administrador') return erro(403, 'Sem permissão.');
  const c = (corpo ?? {}) as {
    username?: string;
    password?: string;
    role_name?: string;
    setor_id?: number | null;
    email?: string | null;
  };
  if (pediuFalha(c.username, c.password)) return erro(500, 'Erro simulado');
  const alvo = dados.usuarios.find((u) => u.id === Number(id));
  if (!cria && !alvo) return erro(404, 'User not found');
  if (c.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email))
    return { status: 422, corpo: { detail: [{ loc: ['body', 'email'], msg: 'e-mail inválido' }] } };
  if (cria && dados.usuarios.some((u) => u.username === c.username))
    return erro(400, 'Username already registered');
  if (c.email && [...dados.emails].some(([dono, e]) => e === c.email && dono !== alvo?.id))
    return erro(400, 'E-mail já cadastrado em outro usuário');

  const perfis = ['Administrador', 'Gerente', 'Gestor', 'Usuário'];
  const nomeDoPerfil = c.role_name ?? alvo?.role.name ?? 'Usuário';
  const mudanca = {
    username: c.username ?? alvo?.username ?? '',
    role: { id: perfis.indexOf(nomeDoPerfil) + 1, name: nomeDoPerfil },
    // Como a API: nulo não mexe, zero tira.
    setor_id: c.setor_id === 0 ? null : (c.setor_id ?? alvo?.setor_id ?? null),
  };
  const usuario = alvo ?? {
    ...mudanca,
    id: proximoId(dados.usuarios),
    created_at: new Date().toISOString(),
  };
  if (cria) dados.usuarios.push(usuario);
  else Object.assign(usuario, mudanca);
  if (c.email) dados.emails.set(usuario.id, c.email);
  else if (c.email !== undefined) dados.emails.delete(usuario.id);
  return ok({ ...usuario, email: dados.emails.get(usuario.id) ?? null });
}

export function responder(
  metodo: string,
  caminho: string,
  corpo: unknown,
  token: string | null,
): Resposta {
  const url = new URL(caminho, 'http://simulado');
  const partes = url.pathname.split('/').filter(Boolean);
  const [recurso, id, sub] = partes;

  if (metodo === 'GET' && url.pathname === '/auth/sso/status') return ok({ ativo: true });

  if (metodo === 'POST' && url.pathname === '/login') {
    const { username, password } = (corpo ?? {}) as Record<string, string>;
    const existe = dados.usuarios.some((u) => u.username === username);
    if (!existe || !password || password === 'errada')
      return erro(401, 'Usuário ou senha incorretos');
    return ok({ access_token: PREFIXO + username, token_type: 'bearer' });
  }

  const usuario = dados.usuarios.find((u) => PREFIXO + u.username === token);
  if (!usuario) return erro(401, 'Não autenticado');
  if (metodo !== 'GET') {
    const gravou =
      recurso === 'inventarios'
        ? (gravarConferencia(metodo, partes, corpo, usuario.id) ??
          gravarInventario(metodo, partes, corpo, usuario))
        : recurso === 'patrimonios'
          ? gravarBem(metodo, id, corpo)
          : recurso === 'anexos'
            ? gravarAnexo(metodo, id, corpo, usuario.id)
            : recurso === 'transferencias'
              ? gravarTransferencia(metodo, partes, corpo, usuario)
              : recurso === 'baixas'
                ? gravarBaixa(metodo, partes, corpo, usuario)
                : recurso === 'categorias' || recurso === 'setores'
                  ? gravarCadastro(metodo, partes, corpo, usuario)
                  : gravarUsuario(metodo, partes, corpo, usuario);
    return gravou ?? erro(501, 'Simulado: ainda não grava');
  }

  if (recurso === 'me') return ok(usuario);
  const admin = usuario.role.name === 'Administrador';
  if (recurso === 'users' && id === 'emails')
    return admin
      ? ok([...dados.emails].map(([user_id, email]) => ({ user_id, email })))
      : erro(403, 'Sem permissão.');

  if (recurso === 'logs') {
    if (!admin) return erro(403, 'Sem permissão.');
    if (id) {
      const log = dados.logs.find((l) => String(l.id) === id);
      return log ? ok(log) : erro(404, 'Não encontrado');
    }
    const busca = normalizar((url.searchParams.get('busca') ?? '').trim());
    const pula = Number(url.searchParams.get('skip') ?? 0);
    const limite = Number(url.searchParams.get('limit') ?? 50);
    const achados = dados.logs
      .filter((l) =>
        [l.acao, l.entidade, l.usuario, nomeDaAcao(l.acao), nomeDaEntidade(l.entidade)].some((v) =>
          normalizar(v).includes(busca),
        ),
      )
      .sort((a, b) => b.id - a.id);
    return ok({
      total: achados.length,
      pagina: Math.floor(pula / limite) + 1,
      limite,
      logs: achados.slice(pula, pula + limite),
    });
  }

  if (recurso === 'inventarios' && sub === 'itens')
    return ok(dados.itensDeInventario.filter((i) => i.inventario_id === Number(id)));
  if (recurso === 'inventarios' && sub === 'estatisticas') return ok(estatisticas(Number(id)));

  if (recurso === 'anexos' && sub === 'download')
    return dados.anexos.some((a) => a.id === Number(id))
      ? ok('Arquivo de exemplo do simulado')
      : erro(404, 'Anexo não encontrado');

  const lista = LISTAS[recurso ?? ''];
  if (!lista || sub) return erro(404, 'Rota não simulada');

  if (!id) {
    if (recurso === 'anexos')
      return ok(
        dados.anexos.filter((a) =>
          (['patrimonio_id', 'baixa_id'] as const).every((campo) => {
            const pedido = url.searchParams.get(campo);
            return !pedido || a[campo] === Number(pedido);
          }),
        ),
      );
    return ok(lista);
  }

  const item = lista.find((i) => Number(i.id) === Number(id));
  if (!item) return erro(404, 'Não encontrado');
  if (recurso === 'inventarios')
    return ok({
      ...item,
      itens: dados.itensDeInventario.filter((i) => i.inventario_id === Number(id)),
    });
  return ok(item);
}

export function pluginSimulado(): Plugin {
  return {
    name: 'controlhs-api-simulada',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/simulado', (req, res) => {
        const partes: Buffer[] = [];
        req.on('data', (p: Buffer) => partes.push(p));
        req.on('end', async () => {
          const bruto = Buffer.concat(partes);
          const tipo = req.headers['content-type'] ?? '';
          let corpo: unknown = null;
          try {
            corpo = tipo.startsWith('multipart/')
              ? Object.fromEntries(
                  await new Response(bruto, { headers: { 'Content-Type': tipo } }).formData(),
                )
              : JSON.parse(bruto.toString() || 'null');
          } catch {
            // Corpo ilegível: a rota responde como se viesse vazio.
          }
          const token = req.headers.authorization?.replace(/^Bearer /, '') ?? null;
          const r = responder(req.method ?? 'GET', req.url ?? '/', corpo, token);
          res.statusCode = r.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(r.corpo));
        });
      });
    },
  };
}
