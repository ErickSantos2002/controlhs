import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import toast from 'react-hot-toast';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { assentar, montar } from '../test/montar';
import { botao, clicar, digitar, temBotao, texto } from '../test/tela';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () => ({ listLogs: vi.fn() }));

import { listLogs } from '../services/controlapi';
import Logs from './Logs';

const api = vi.mocked(listLogs);
const registro = (id: number, resto = {}) => ({
  id,
  acao: `Ação ${id}`,
  entidade: 'patrimonios',
  entidade_id: 7,
  usuario_id: 1,
  usuario: 'ana',
  criado_em: new Date(2026, 0, 5, 14, 30).toISOString(),
  detalhes: { dados: { nome: 'Mesa' } },
  ...resto,
});
/** 25 registros, do mais novo ao mais antigo, como a API entrega. */
const TODOS = Array.from({ length: 25 }, (_, i) => registro(25 - i));
type Pedido = Parameters<typeof listLogs>[0];
const servir = async ({ skip, limit }: Pedido) => ({
  total: TODOS.length,
  logs: TODOS.slice(skip, skip + limit),
});

let desmontar = () => {};
let local: ReturnType<typeof useLocation>;
function Espia() {
  local = useLocation();
  return null;
}
async function abrir(busca = '') {
  desmontar = (
    await montar(
      <MemoryRouter initialEntries={[`/logs${busca}`]}>
        <Espia />
        <Logs />
      </MemoryRouter>,
    )
  ).desmontar;
}
const acoes = () =>
  [...document.querySelectorAll('tbody tr')].map((l) => l.querySelector('button')!.textContent);
const naJanela = () => document.querySelector('[role="dialog"]')?.textContent ?? '';
const buscar = async (valor: string) => {
  await digitar('Buscar por ação, entidade ou usuário', valor);
  await act(async () => new Promise<void>((r) => setTimeout(r, 330)));
  await assentar();
};

beforeEach(() => {
  vi.clearAllMocks();
  api.mockReset().mockImplementation(servir);
});
afterEach(() => desmontar());

describe('Log de Auditoria', () => {
  it('mostra as colunas e a primeira página', async () => {
    await abrir();
    expect([...document.querySelectorAll('th')].map((t) => t.textContent)).toEqual([
      'Ação',
      'Entidade',
      'ID',
      'Usuário',
      'Data',
    ]);
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith({ skip: 0, limit: 10, busca: undefined });
    expect(acoes()).toHaveLength(10);
    const linha = document.querySelector('tbody tr')!.textContent!;
    for (const t of ['Ação 25', 'Patrimônio', '#7', 'ana', '05/01/2026']) expect(linha).toContain(t);
  });

  it('a página fica no endereço, e buscar volta à primeira', async () => {
    await abrir('?pagina=2');
    expect(api).toHaveBeenLastCalledWith({ skip: 10, limit: 10, busca: undefined });
    expect(acoes()[0]).toBe('Ação 15');
    await buscar(' Usuário ');
    expect(new URLSearchParams(local.search).get('busca')).toContain('Usuário');
    expect(local.search).not.toContain('pagina');
    expect(api).toHaveBeenLastCalledWith({ skip: 0, limit: 10, busca: 'Usuário' });
  });

  it('página que não existe vira a última', async () => {
    await abrir('?pagina=99');
    expect(acoes()).toEqual(['Ação 5', 'Ação 4', 'Ação 3', 'Ação 2', 'Ação 1']);
    expect(texto()).not.toContain('Nenhum registro');
  });

  it('resposta atrasada não apaga a mais nova', async () => {
    let atrasada!: (v: { total: number; logs: ReturnType<typeof registro>[] }) => void;
    api.mockImplementationOnce(() => new Promise((r) => (atrasada = r)));
    await abrir();
    api.mockResolvedValueOnce({ total: 1, logs: [registro(3)] });
    await buscar('ana');
    await act(async () => atrasada({ total: 1, logs: [registro(99)] }));
    await assentar();
    expect(acoes()).toEqual(['Ação 3']);
  });

  it.each([
    ['', 3, 'Ação 5'],
    ['?pagina=2', 3, 'Ação 5'],
  ])('dois cliques em Próxima antes da resposta (%j) levam à página %i', async (de, fim, linha) => {
    await abrir(de);
    const soltar: (() => void)[] = [];
    api.mockImplementation(
      (p) => new Promise((r) => soltar.push(() => void servir(p).then(r))),
    );
    await clicar('Próxima');
    if (!botao('Próxima').disabled) await clicar('Próxima');
    expect(new URLSearchParams(local.search).get('pagina')).toBe(String(fim));
    // A mais nova responde primeiro; as atrasadas não podem desfazê-la.
    for (const responder of soltar.reverse()) await act(async () => responder());
    await assentar();
    expect(acoes()[0]).toBe(linha);
    expect(botao('Próxima').disabled).toBe(true);
  });

  it('vazio com e sem busca', async () => {
    api.mockResolvedValue({ total: 0, logs: [] });
    await abrir();
    expect(texto()).toContain('Nenhum registro no log.');
    await buscar('nada');
    expect(texto()).toContain('Nenhum registro para mostrar com essa busca.');
    await clicar('Limpar');
    expect(local.search).toBe('');
  });

  it('erro na primeira carga oferece tentar de novo', async () => {
    api.mockRejectedValueOnce(new Error('x'));
    await abrir();
    expect(texto()).toContain('Não foi possível carregar o log');
    await clicar('Tentar novamente');
    expect(acoes()).toHaveLength(10);
  });

  it('falha ao atualizar mantém a lista e avisa', async () => {
    await abrir();
    api.mockRejectedValueOnce(new Error('x'));
    await clicar('Atualizar');
    expect(acoes()).toHaveLength(10);
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it('falha em busca nova não deixa a lista antiga passar por resultado', async () => {
    await abrir();
    api.mockRejectedValueOnce(new Error('x'));
    await buscar('ana');
    expect(acoes()).toEqual([]);
    expect(temBotao('Tentar novamente')).toBe(true);
  });

  it('o detalhe mostra ação, quem, quando e o conteúdo', async () => {
    const longo = 'x'.repeat(300);
    api.mockResolvedValue({
      total: 2,
      logs: [
        registro(1, { acao: 'alteracao_de_email', entidade: 'users', detalhes: { obs: longo } }),
        registro(2, { detalhes: null, entidade_id: null, usuario: 'Sistema' }),
      ],
    });
    await abrir();
    await clicar('Alteração de e-mail');
    for (const t of ['Alteração de e-mail', 'Usuário', '#7', 'ana', '05/01/2026', longo])
      expect(naJanela()).toContain(t);
    expect(document.querySelector('pre')!.className).toContain('whitespace-pre-wrap');
    await clicar(botao('Fechar', document.querySelector('[role="dialog"]')!));
    await clicar('Ação 2');
    expect(naJanela()).toContain('Este registro não guardou detalhes.');
    expect(document.querySelector('pre')).toBeNull();
  });
});
