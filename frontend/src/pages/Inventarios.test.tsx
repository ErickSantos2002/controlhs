import { act } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import toast from 'react-hot-toast';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { assentar, montar } from '../test/montar';
import { botao, campo, clicar, digitar, escolher, seletor, temBotao, texto } from '../test/tela';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () =>
  Object.fromEntries(
    [
      'listPatrimonios',
      'listCategorias',
      'listSetores',
      'listUsuarios',
      'listInventarios',
      'createInventario',
      'updateInventario',
      'deleteInventario',
      'getInventario',
      'finalizarInventario',
      'cancelarInventario',
      'atualizarItemInventario',
    ].map((n) => [n, vi.fn()]),
  ),
);
vi.mock('../lib/relatorioDeInventario', () => ({ baixarRelatorio: vi.fn() }));

import { InventarioProvider } from '../context/InventarioContext';
import { PatrimoniosProvider } from '../context/PatrimoniosContext';
import { baixarRelatorio } from '../lib/relatorioDeInventario';
import * as controlapi from '../services/controlapi';
import InventarioConferencia from './InventarioConferencia';
import Inventarios from './Inventarios';

const api = vi.mocked(controlapi) as unknown as Record<string, ReturnType<typeof vi.fn>>;
const recusa = (detail: unknown) => ({ response: { data: { detail } } });

const sessao = (id: number, resto = {}) => ({
  id,
  titulo: `Sessão ${id}`,
  descricao: null,
  tipo: 'geral',
  filtro_setor_id: null,
  filtro_categoria_id: null,
  status: 'em_andamento',
  responsavel_id: 1,
  data_inicio: new Date(2026, 0, id, 12).toISOString(),
  data_fim: null,
  ...resto,
});
const TRES = [
  sessao(1),
  sessao(2, {
    titulo: 'Oficina',
    descricao: 'Bancada',
    tipo: 'por_setor',
    filtro_setor_id: 1,
    status: 'concluido',
  }),
  sessao(3, { status: 'cancelado', tipo: 'por_setor', responsavel_id: 2 }),
];
const item = (patrimonio_id: number, situacao: string) => ({
  id: patrimonio_id + 100,
  patrimonio_id,
  situacao,
  observacoes: null,
  patrimonio: { id: patrimonio_id, nome: `Bem ${patrimonio_id}`, numero_serie: null },
});

let desmontar = () => {};
let local: ReturnType<typeof useLocation>;
function Espia() {
  local = useLocation();
  return null;
}
async function abrir(role = 'Administrador', busca = '') {
  const auth = { token: 't', user: { id: 3, role, username: 'caio' } } as React.ContextType<
    typeof AuthContext
  >;
  desmontar = (
    await montar(
      <AuthContext.Provider value={auth}>
        <PatrimoniosProvider>
          <InventarioProvider>
            <MemoryRouter initialEntries={[`/inventarios${busca}`]}>
              <Espia />
              <Routes>
                <Route path="/inventarios" element={<Inventarios />} />
                <Route path="/inventarios/:id/conferencia" element={<InventarioConferencia />} />
              </Routes>
            </MemoryRouter>
          </InventarioProvider>
        </PatrimoniosProvider>
      </AuthContext.Provider>,
    )
  ).desmontar;
}
const linhas = () => [...document.querySelectorAll('main tbody tr, tbody tr')];
const ids = () => linhas().map((l) => l.querySelector('td')!.textContent);
const janela = () => document.querySelector('[role="dialog"]');
const naJanela = () => janela()?.textContent ?? '';
const numeros = () => document.querySelector('dl[aria-label="Números"]')!.textContent;
const acoes = (id: number) =>
  [...linhas().find((l) => l.textContent!.startsWith(`#${id}`))!.querySelectorAll('[aria-label]')].map(
    (b) => b.getAttribute('aria-label')!.replace(/ (Sessão|Oficina).*/, ''),
  );

beforeEach(() => {
  vi.clearAllMocks();
  for (const f of Object.values(api)) f.mockReset().mockResolvedValue([]);
  vi.mocked(baixarRelatorio).mockReset().mockResolvedValue(undefined);
  api.listInventarios.mockResolvedValue(TRES);
  api.listPatrimonios.mockResolvedValue([
    { id: 1, nome: 'Mesa', status: 'ativo', setor_id: 1, categoria_id: 1 },
    { id: 2, nome: 'Torno', status: 'baixado', setor_id: 1, categoria_id: 1 },
  ]);
  api.listSetores.mockResolvedValue([
    { id: 1, nome: 'Oficina' },
    { id: 2, nome: 'Vazio' },
  ]);
  api.listCategorias.mockResolvedValue([{ id: 1, nome: 'Móveis' }]);
  api.listUsuarios.mockResolvedValue([
    { id: 1, username: 'ana' },
    { id: 2, username: 'beto' },
    { id: 3, username: 'caio' },
  ]);
  api.getInventario.mockImplementation(async (id: number) => ({
    ...TRES.find((s) => s.id === id),
    itens: [item(20, 'pendente'), item(3, 'encontrado')],
  }));
});
afterEach(() => desmontar());

describe('lista de inventários', () => {
  it('mostra as colunas, os números e as linhas, a mais nova primeiro', async () => {
    await abrir();
    expect(
      [...document.querySelectorAll('th')].map((t) => t.textContent!.replace(/[↑↓↕]/g, '')),
    ).toEqual(['ID', 'Título', 'Tipo', 'Status', 'Responsável', 'Início', 'Ações']);
    expect(ids()).toEqual(['#3', '#2', '#1']);
    const [excluido, oficina] = linhas().map((l) => l.textContent);
    expect(excluido).toContain('Por setor (setor excluído)');
    for (const t of ['Oficina', 'Bancada', 'Por setor: Oficina', 'Concluído', 'ana', '02/01/2026'])
      expect(oficina).toContain(t);
    expect(numeros()).toBe('Total3Em andamento1Concluídos1Cancelados1');
  });

  it('filtros no endereço; os números seguem, e Limpar volta a tudo', async () => {
    await abrir('Usuário', '?tipo=por_setor');
    expect(ids()).toEqual(['#3', '#2']);
    expect(numeros()).toContain('Total2');
    await escolher('Status', 'Cancelado');
    expect(local.search).toBe('?status=cancelado&tipo=por_setor');
    expect(ids()).toEqual(['#3']);
    await clicar('Limpar');
    expect(local.search).toBe('');
    expect(ids()).toHaveLength(3);
  });

  it('responsável e período ficam em Mais filtros, com contagem', async () => {
    await abrir('Administrador', '?responsavel=1&de=2026-01-02');
    expect(ids()).toEqual(['#2']);
    expect(texto()).toMatch(/Mais filtros\s*\(?2/);
    await clicar([...document.querySelectorAll('button')].find((b) => b.textContent!.startsWith('Mais filtros'))!);
    await digitar('Iniciado até', '2026-01-01');
    expect(ids()).toEqual([]);
    expect(texto()).toContain('Nenhum inventário para mostrar com esses filtros.');
  });

  it('mostra de 10 em 10', async () => {
    api.listInventarios.mockResolvedValue(Array.from({ length: 12 }, (_, i) => sessao(i + 1)));
    await abrir('Administrador', '?pagina=2');
    expect(ids()).toEqual(['#2', '#1']);
  });

  it.each([
    ['Administrador', ['Conferir', 'Editar', 'Excluir'], ['Baixar PDF de', 'Excluir'], ['Excluir']],
    ['Gerente', ['Conferir', 'Editar'], ['Baixar PDF de'], []],
    ['Gestor', [], ['Baixar PDF de'], []],
    ['Usuário', [], ['Baixar PDF de'], []],
  ])('ações de %s', async (role, aberta, concluida, cancelada) => {
    await abrir(role);
    expect(acoes(1)).toEqual(aberta);
    expect(acoes(2)).toEqual(concluida);
    expect(acoes(3)).toEqual(cancelada);
    expect(temBotao('Novo inventário')).toBe(['Administrador', 'Gerente'].includes(role));
  });

  it('erro na primeira carga oferece tentar de novo; Atualizar busca de novo', async () => {
    api.listInventarios.mockRejectedValue(recusa('Fora do ar.'));
    await abrir();
    expect(texto()).toContain('Fora do ar.');
    api.listInventarios.mockResolvedValue(TRES);
    await clicar('Tentar novamente');
    expect(ids()).toHaveLength(3);
    api.listInventarios.mockResolvedValue([TRES[0]]);
    await clicar('Atualizar');
    expect(ids()).toEqual(['#1']);
  });
});

describe('cadastros e mudanças de outra pessoa', () => {
  it('ao entrar e ao Atualizar, busca também os cadastros', async () => {
    await abrir();
    const antes = api.listSetores.mock.calls.length;
    api.listSetores.mockResolvedValue([{ id: 7, nome: 'Almoxarifado' }]);
    await clicar('Atualizar');
    expect(api.listSetores.mock.calls.length).toBeGreaterThan(antes);
    await clicar('Novo inventário');
    await escolher('Tipo *', 'Por setor');
    await escolher('Setor *', 'Almoxarifado');
  });

  it('voltar para a tela traz o setor criado enquanto isso', async () => {
    await abrir();
    await clicar('Conferir Sessão 1');
    api.listSetores.mockResolvedValue([{ id: 1, nome: 'Oficina nova' }]);
    await clicar('Voltar para Inventários');
    expect(texto()).toContain('Por setor: Oficina nova');
  });

  it('sem os cadastros, mostra o erro e deixa tentar de novo', async () => {
    api.listSetores.mockRejectedValue(recusa('Cadastros fora do ar.'));
    await abrir();
    expect(texto()).toContain('Cadastros fora do ar.');
    api.listSetores.mockResolvedValue([{ id: 1, nome: 'Oficina' }]);
    await clicar('Tentar novamente');
    expect(texto()).toContain('Por setor: Oficina');
  });

  it('abrir uma sessão excluída ou já encerrada atualiza a lista atrás', async () => {
    await abrir();
    api.getInventario.mockRejectedValueOnce(recusa('Inventário não encontrado'));
    api.listInventarios.mockResolvedValue([TRES[0], TRES[2]]);
    await clicar('Oficina');
    expect(naJanela()).toContain('Inventário não encontrado');
    expect(ids()).toEqual(['#3', '#1']);
    await clicar('Fechar');

    const encerrada = sessao(1, { status: 'cancelado' });
    api.getInventario.mockResolvedValue({ ...encerrada, itens: [] });
    api.listInventarios.mockResolvedValue([encerrada]);
    await clicar('Sessão 1');
    expect(linhas()[0].textContent).toContain('Cancelado');
    expect(temBotao('Conferir', janela()!)).toBe(false);
  });

  it('PDF de uma sessão excluída avisa e atualiza a lista', async () => {
    await abrir();
    api.getInventario.mockRejectedValue(recusa('Inventário não encontrado'));
    api.listInventarios.mockResolvedValue([TRES[0]]);
    await clicar('Baixar PDF de Oficina');
    expect(toast.error).toHaveBeenCalledWith('Inventário não encontrado');
    expect(ids()).toEqual(['#1']);
  });
});

describe('criar e editar', () => {
  it('por setor manda só o setor, com quem cria de responsável, e entra na lista', async () => {
    await abrir('Gerente');
    await clicar('Novo inventário');
    expect(seletor('Responsável').textContent).toContain('caio');
    expect(naJanela()).toContain('2 bens entram neste inventário, 1 já baixado.');
    await digitar('Título *', '  Sala nova ');
    await escolher('Tipo *', 'Por categoria');
    await escolher('Categoria *', 'Móveis');
    await escolher('Tipo *', 'Por setor');
    expect(naJanela()).not.toContain('entram');
    await escolher('Setor *', 'Vazio');
    expect(naJanela()).toContain('Nenhum bem entra');
    await escolher('Setor *', 'Oficina');
    api.createInventario.mockResolvedValue(sessao(9, { titulo: 'Sala nova' }));
    await clicar('Criar inventário');
    expect(api.createInventario).toHaveBeenCalledWith({
      titulo: 'Sala nova',
      descricao: null,
      tipo: 'por_setor',
      filtro_setor_id: 1,
      filtro_categoria_id: null,
      responsavel_id: 3,
    });
    expect(janela()).toBeNull();
    expect(ids()).toContain('#9');
  });

  it('título curto ou setor por escolher não envia', async () => {
    await abrir();
    await clicar('Novo inventário');
    await digitar('Título *', ' ab ');
    await escolher('Tipo *', 'Por setor');
    await clicar('Criar inventário');
    expect(naJanela()).toContain('pelo menos 3 letras');
    expect(naJanela()).toContain('Selecione um setor');
    expect(api.createInventario).not.toHaveBeenCalled();
  });

  it('dois cliques seguidos criam um só; a recusa fica na janela com o que foi digitado', async () => {
    await abrir();
    await clicar('Novo inventário');
    await digitar('Título *', 'Anual');
    let recusar!: (e: unknown) => void;
    api.createInventario.mockReturnValue(new Promise((_, r) => (recusar = r)));
    const criar = botao('Criar inventário');
    await act(async () => {
      criar.click();
      criar.click();
    });
    expect(api.createInventario).toHaveBeenCalledTimes(1);
    await act(async () => recusar(recusa('Setor não encontrado')));
    await assentar();
    expect(naJanela()).toContain('Setor não encontrado');
    expect(campo('Título *').value).toBe('Anual');
  });

  it('editar muda título, descrição e responsável, e não oferece status nem tipo', async () => {
    await abrir();
    await clicar('Editar Sessão 1');
    expect(janela()!.querySelectorAll('button[aria-haspopup]')).toHaveLength(1);
    expect(naJanela()).toContain('Para encerrar, use Conferir');
    await digitar('Título *', 'Renomeada');
    api.updateInventario.mockResolvedValue(sessao(1, { titulo: 'Renomeada' }));
    await clicar('Salvar');
    expect(api.updateInventario).toHaveBeenCalledWith(1, {
      titulo: 'Renomeada',
      descricao: null,
      responsavel_id: 1,
    });
    expect(linhas()[2].textContent).toContain('Renomeada');
  });

  it('editar uma sessão que acabou de ser encerrada mostra a recusa e atualiza a lista', async () => {
    await abrir();
    await clicar('Editar Sessão 1');
    api.updateInventario.mockRejectedValue(recusa('Não é possível atualizar'));
    api.listInventarios.mockResolvedValue([sessao(1, { status: 'cancelado' })]);
    await clicar('Salvar');
    expect(naJanela()).toContain('Não é possível atualizar');
    expect(ids()).toEqual(['#1']);
    expect(linhas()[0].textContent).toContain('Cancelado');
  });
});

describe('excluir, detalhe e PDF', () => {
  it('excluir confirma; a recusa fica na janela e a lista continua', async () => {
    await abrir();
    await clicar('Excluir Oficina');
    expect(naJanela()).toContain('itens');
    api.deleteInventario.mockRejectedValueOnce(recusa('Sem conexão com o banco'));
    await clicar('Excluir inventário');
    expect(naJanela()).toContain('Sem conexão com o banco');
    expect(ids()).toHaveLength(3);
    api.listInventarios.mockResolvedValue([TRES[0], TRES[2]]);
    await clicar('Excluir inventário');
    expect(api.deleteInventario).toHaveBeenLastCalledWith(2);
    expect(janela()).toBeNull();
    expect(ids()).toEqual(['#3', '#1']);
  });

  it('o detalhe mostra os números, os pendentes e os itens pelo ID', async () => {
    await abrir('Usuário');
    await clicar('Oficina');
    expect(janela()!.querySelector('dl[aria-label="Números do inventário"]')!.textContent).toBe(
      'Total2Encontrados1Não encontrados0Divergências0Conferidos0Pendentes1',
    );
    const itens = [...janela()!.querySelectorAll('tbody tr')].map((l) => l.textContent);
    expect(itens[0]).toContain('#0003Bem 3');
    expect(itens[1]).toContain('Pendente');
    expect(naJanela()).toContain('Por setor: Oficina');
    expect(temBotao('Conferir', janela()!)).toBe(false);
    await clicar(botao('Baixar PDF', janela()!));
    expect(baixarRelatorio).toHaveBeenCalledWith(
      expect.objectContaining({ id: 2, itens: expect.any(Array) }),
      expect.anything(),
    );
  });

  it('erro no detalhe oferece tentar de novo; sem itens, diz isso', async () => {
    await abrir();
    api.getInventario.mockRejectedValueOnce(recusa('Inventário não encontrado'));
    await clicar(linhas()[0]);
    expect(naJanela()).toContain('Inventário não encontrado');
    api.getInventario.mockResolvedValue({ ...TRES[2], itens: [] });
    await clicar('Tentar novamente');
    expect(naJanela()).toContain('Este inventário não tem itens.');
    expect(naJanela()).toContain('Por setor (setor excluído)');
  });

  it('PDF que falha avisa, e nada fecha', async () => {
    await abrir();
    vi.mocked(baixarRelatorio).mockRejectedValue(new Error('x'));
    await clicar('Baixar PDF de Oficina');
    expect(toast.error).toHaveBeenCalledWith('Não foi possível gerar o PDF. Tente novamente.');
    expect(ids()).toHaveLength(3);
    expect(janela()).toBeNull();
  });

  it('conferir, finalizar e voltar: a lista mostra concluído, com o mesmo filtro', async () => {
    await abrir('Gerente', '?tipo=geral');
    await clicar('Conferir Sessão 1');
    expect(local.pathname).toBe('/inventarios/1/conferencia');
    await clicar('Finalizar');
    api.finalizarInventario.mockResolvedValue(sessao(1, { status: 'concluido' }));
    api.listInventarios.mockResolvedValue([sessao(1, { status: 'concluido' })]);
    await clicar('Finalizar inventário');
    expect(local.pathname + local.search).toBe('/inventarios?tipo=geral');
    expect(linhas()[0].textContent).toContain('Concluído');
  });

  it('do detalhe também se confere, e o Voltar devolve o filtro', async () => {
    await abrir('Administrador', '?status=em_andamento');
    await clicar('Sessão 1');
    await clicar(botao('Conferir', janela()!));
    await clicar('Voltar para Inventários');
    expect(local.pathname + local.search).toBe('/inventarios?status=em_andamento');
  });
});
