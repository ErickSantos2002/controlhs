import type { Plugin } from 'vite';
import * as dados from './dados';

/**
 * API de mentira, só para o servidor local (`npm run dev:simulado`).
 *
 * Existe porque o `npm run dev` fala com a API de PRODUÇÃO. Aqui nada sai do
 * computador: o que não está previsto responde 404 e escrita responde 501. A
 * exceção são a conferência de inventário, os bens e os anexos, que gravam em
 * memória até reiniciar.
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
        ? gravarConferencia(metodo, partes, corpo, usuario.id)
        : recurso === 'patrimonios'
          ? gravarBem(metodo, id, corpo)
          : recurso === 'anexos'
            ? gravarAnexo(metodo, id, corpo, usuario.id)
            : null;
    return gravou ?? erro(501, 'Simulado: ainda não grava');
  }

  if (recurso === 'me') return ok(usuario);
  if (recurso === 'users' && id === 'emails') return ok([]);

  if (recurso === 'logs') {
    if (id) {
      const log = dados.logs.find((l) => String(l.id) === id);
      return log ? ok(log) : erro(404, 'Não encontrado');
    }
    return ok({ total: dados.logs.length, pagina: 1, limite: 100, logs: dados.logs });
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
