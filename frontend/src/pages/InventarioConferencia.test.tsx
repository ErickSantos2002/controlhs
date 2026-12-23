import { act } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ItemInventario, SituacaoItem, StatusInventario } from '../types/inventarios.types';
import { AuthContext } from '../context/AuthContext';
import { assentar, montar } from '../test/montar';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () => ({
  getInventario: vi.fn(),
  atualizarItemInventario: vi.fn(),
  finalizarInventario: vi.fn(),
  cancelarInventario: vi.fn(),
  login: vi.fn(),
  getMe: vi.fn(),
  trocarTicketSso: vi.fn(),
}));

import * as controlapi from '../services/controlapi';
import InventarioConferencia from './InventarioConferencia';

const api = vi.mocked(controlapi);
let caixa: HTMLElement;
let desmontar = () => {};

const item = (
  id: number,
  nome: string,
  serie: string | null,
  situacao: SituacaoItem = 'pendente',
): ItemInventario => ({
  id: id + 1000,
  inventario_id: 1,
  patrimonio_id: id,
  situacao,
  observacoes: null,
  criado_em: '',
  atualizado_em: '',
  patrimonio: { id, nome, numero_serie: serie },
});
let itens: ItemInventario[];
let status: StatusInventario;

beforeEach(() => {
  vi.resetAllMocks();
  status = 'em_andamento';
  itens = [item(12, 'Mesa', null), item(30, 'Notebook', 'X0999'), item(45, 'Cadeira', null, 'conferido')];
  api.getInventario.mockImplementation(async () => ({
    id: 1,
    titulo: 'Sessão do Comercial',
    descricao: 'Contagem anual',
    tipo: 'geral',
    status,
    data_inicio: '',
    criado_em: '',
    atualizado_em: '',
    itens,
  }));
  api.atualizarItemInventario.mockImplementation(async (_inv: number, id: number, mudanca: object) => ({
    ...itens.find((i) => i.id === id)!,
    ...mudanca,
  }));
});
afterEach(() => desmontar());

async function abrir(role = 'Administrador', endereco = '/inventarios/1/conferencia') {
  const auth = { user: { id: 1, username: 'fulano', role } } as unknown as React.ContextType<
    typeof AuthContext
  >;
  const r = await montar(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[endereco]}>
        <Routes>
          <Route path="/inventarios" element={<p>lista de inventários</p>} />
          <Route path="/inventarios/:id/conferencia" element={<InventarioConferencia />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  caixa = r.caixa;
  desmontar = r.desmontar;
}

const campo = () => caixa.querySelector<HTMLInputElement>('input[type="search"]')!;
const escrever = (el: HTMLInputElement | HTMLTextAreaElement, texto: string) =>
  act(async () => {
    const dono = el instanceof HTMLInputElement ? HTMLInputElement : HTMLTextAreaElement;
    Object.getOwnPropertyDescriptor(dono.prototype, 'value')!.set!.call(el, texto);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
/** O leitor de código de barras: digita e manda Enter. */
async function ler(texto: string) {
  await escrever(campo(), texto);
  await act(async () => campo().form!.requestSubmit());
}
const linhas = () => [...caixa.querySelectorAll('li[data-bem]')];
const nomes = () => linhas().map((l) => l.querySelector('[data-nome]')!.textContent);
const linha = (nome: string) => linhas().find((l) => l.textContent!.includes(nome))!;
const botao = (nome: string, raiz: ParentNode = caixa) =>
  [...raiz.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent!.trim() === nome,
  );
const clicar = async (nome: string, raiz?: ParentNode) => {
  await act(async () => botao(nome, raiz)!.click());
  await assentar();
};
const janela = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
async function filtrar(rotulo: string) {
  await act(async () => caixa.querySelector<HTMLElement>('[aria-haspopup="listbox"]')!.click());
  await act(async () =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')]
      .find((o) => o.textContent === rotulo)!
      .click(),
  );
}

describe('leitor de etiqueta', () => {
  it('mostra só o bem lido; marcar avança sem esperar a API', async () => {
    await abrir();
    await ler('0012');
    expect(nomes()).toEqual(['Mesa']);

    api.atualizarItemInventario.mockReturnValue(new Promise(() => {}));
    await clicar('Encontrado', linha('Mesa'));
    expect(api.atualizarItemInventario).toHaveBeenCalledWith(1, 1012, { situacao: 'encontrado' });
    expect(campo().value).toBe('');
    expect(document.activeElement).toBe(campo());
    expect(nomes()).toEqual(['Mesa', 'Notebook', 'Cadeira']);
  });

  it('confirmar a situação que já vale também avança, sem gravar', async () => {
    await abrir();
    await ler('45');
    await clicar('Conferido', linha('Cadeira'));
    expect(api.atualizarItemInventario).not.toHaveBeenCalled();
    expect(campo().value).toBe('');
  });

  it('Divergência fica no bem até salvar a observação', async () => {
    await abrir();
    await ler('0012');
    await clicar('Divergência', linha('Mesa'));
    expect(nomes()).toEqual(['Mesa']);
    expect(document.activeElement?.tagName).not.toBe('TEXTAREA');

    await escrever(caixa.querySelector('textarea')!, 'outra sala');
    await clicar('Salvar');
    expect(api.atualizarItemInventario).toHaveBeenLastCalledWith(1, 1012, {
      observacoes: 'outra sala',
    });
    expect(nomes()).toHaveLength(3);
    expect(document.activeElement).toBe(campo());
  });

  it('ou até tocar em "Próximo", sem salvar observação', async () => {
    await abrir();
    await ler('0012');
    await clicar('Divergência', linha('Mesa'));
    await clicar('Próximo');
    expect(api.atualizarItemInventario).toHaveBeenCalledTimes(1);
    expect(nomes()).toHaveLength(3);
  });

  it('observação que não gravou não avança nem se perde', async () => {
    await abrir();
    await ler('0012');
    await clicar('Divergência', linha('Mesa'));
    await escrever(caixa.querySelector('textarea')!, 'outra sala');
    api.atualizarItemInventario.mockRejectedValueOnce(new Error('rede'));
    await clicar('Salvar');
    expect(nomes()).toEqual(['Mesa']);
    expect(caixa.querySelector('textarea')!.value).toBe('outra sala');
  });

  it('com observação escrita e não salva, marcar não avança', async () => {
    await abrir();
    await ler('0012');
    await clicar('Observação', linha('Mesa'));
    await escrever(caixa.querySelector('textarea')!, 'riscado');
    await clicar('Encontrado', linha('Mesa'));
    expect(nomes()).toEqual(['Mesa']);
    expect(caixa.querySelector('textarea')!.value).toBe('riscado');
    expect(caixa.querySelector('[data-nao-salvos]')).toBeNull();

    await clicar('Próximo');
    expect(caixa.querySelector('[data-nao-salvos]')).not.toBeNull();
    await escrever(campo(), 'note');
    expect(caixa.querySelector('[data-nao-salvos]')!.textContent).toContain('#0012 Mesa');
  });

  it('Divergência que não gravou não some ao salvar a observação', async () => {
    await abrir();
    await ler('0012');
    api.atualizarItemInventario.mockRejectedValueOnce(new Error('rede'));
    await clicar('Divergência', linha('Mesa'));
    await escrever(caixa.querySelector('textarea')!, 'outra sala');
    await clicar('Salvar');
    expect(nomes()).toEqual(['Mesa']);
    expect(caixa.querySelector('[data-falhas]')!.textContent).toContain('#0012 Mesa: Divergência');
  });

  it('observação que grava tarde não apaga a leitura seguinte', async () => {
    await abrir();
    await ler('0012');
    await clicar('Divergência', linha('Mesa'));
    await escrever(caixa.querySelector('textarea')!, 'outra sala');
    let responder!: (v: unknown) => void;
    api.atualizarItemInventario.mockReturnValueOnce(new Promise((r) => (responder = r)));
    await clicar('Salvar');
    await ler('0030');
    await act(async () => responder({ ...itens[0], situacao: 'divergencia', observacoes: 'outra sala' }));
    await assentar();
    expect(campo().value).toBe('0030');
    expect(nomes()).toEqual(['Notebook']);
  });

  it('"Próximo" não deixa caixa de observação vazia aberta', async () => {
    await abrir();
    await ler('0012');
    await clicar('Divergência', linha('Mesa'));
    await clicar('Próximo');
    expect(caixa.querySelector('textarea')).toBeNull();
  });

  it('bem de fora da sessão avisa, mesmo que o número esteja numa série', async () => {
    await abrir();
    await ler('0999');
    expect(caixa.textContent).toContain('O bem 999 não está neste inventário.');
    expect(nomes()).toEqual(['Notebook']);
    await escrever(campo(), '09');
    expect(caixa.textContent).not.toContain('não está neste inventário');
  });

  it('depois de ler, o texto fica selecionado para a próxima leitura o trocar', async () => {
    await abrir();
    await ler('0999');
    expect([campo().selectionStart, campo().selectionEnd]).toEqual([0, 4]);
  });

  it('texto com Enter só busca', async () => {
    await abrir();
    await ler('note');
    expect(nomes()).toEqual(['Notebook']);
    expect(caixa.textContent).not.toContain('não está neste inventário');
    await clicar('Encontrado', linha('Notebook'));
    expect(campo().value).toBe('note');
  });
});

describe('lista', () => {
  it('sem leitor, marcar não mexe na busca nem no foco', async () => {
    await abrir();
    await clicar('Encontrado', linha('Mesa'));
    expect(document.activeElement).not.toBe(campo());
    expect(caixa.textContent).toContain('3 itens · 2 com resposta');
  });

  it('o filtro só esconde o recém-marcado quando muda', async () => {
    await abrir();
    await filtrar('Pendente');
    expect(nomes()).toEqual(['Mesa', 'Notebook']);
    await clicar('Encontrado', linha('Mesa'));
    expect(nomes()).toEqual(['Mesa', 'Notebook']);
    await filtrar('Todas as situações');
    await filtrar('Pendente');
    expect(nomes()).toEqual(['Notebook']);
  });

  it('o que não gravou fica avisado no topo até gravar', async () => {
    await abrir();
    api.atualizarItemInventario.mockRejectedValueOnce(new Error('rede'));
    await ler('0012');
    await clicar('Encontrado', linha('Mesa'));
    const aviso = () => caixa.querySelector('[data-falhas]');
    expect(aviso()!.textContent).toContain('#0012 Mesa');
    await clicar('Encontrado', linha('Mesa'));
    expect(aviso()).toBeNull();
  });

  it('desistir da observação que falhou tira o aviso', async () => {
    await abrir();
    await clicar('Observação', linha('Mesa'));
    await escrever(caixa.querySelector('textarea')!, 'riscada');
    api.atualizarItemInventario.mockRejectedValueOnce(new Error('rede'));
    await clicar('Salvar');
    expect(caixa.querySelector('[data-falhas]')!.textContent).toContain('#0012 Mesa: observação');
    await clicar('Cancelar');
    expect(caixa.querySelector('[data-falhas]')).toBeNull();
  });

  it('o rascunho da observação sobrevive à busca', async () => {
    await abrir();
    await clicar('Observação', linha('Mesa'));
    await escrever(caixa.querySelector('textarea')!, 'riscada');
    await escrever(campo(), 'note');
    expect(caixa.querySelector('textarea')).toBeNull();
    await escrever(campo(), '');
    expect(caixa.querySelector('textarea')!.value).toBe('riscada');
  });

  it('sem resultado, "Limpar" volta à lista inteira', async () => {
    await abrir();
    await filtrar('Pendente');
    await escrever(campo(), 'zzz');
    expect(caixa.textContent).toContain('Nenhum item com esta busca ou situação.');
    await clicar('Limpar');
    expect(nomes()).toHaveLength(3);
  });

  it('sessão sem itens', async () => {
    itens = [];
    await abrir();
    expect(caixa.textContent).toContain('Este inventário não tem itens.');
  });
});

describe('finalizar e cancelar', () => {
  it('finaliza avisando dos pendentes e do que não foi salvo', async () => {
    api.finalizarInventario.mockResolvedValue({});
    await abrir();
    await clicar('Observação', linha('Mesa'));
    await escrever(caixa.querySelector('textarea')!, 'riscada');
    await clicar('Finalizar');
    expect(janela().textContent).toContain('2 itens ainda estão pendentes.');
    expect(janela().textContent).toContain('#0012 Mesa');
    await escrever(janela().querySelector('textarea')!, 'tudo certo');
    await clicar('Finalizar inventário', janela());
    expect(api.finalizarInventario).toHaveBeenCalledWith(1, { observacoes_finais: 'tudo certo' });
    expect(caixa.textContent).toContain('lista de inventários');
  });

  it('ao abrir a janela, conta o que outra pessoa já conferiu', async () => {
    await abrir();
    itens = itens.map((i) => ({ ...i, situacao: 'encontrado' as const }));
    await clicar('Finalizar');
    expect(janela().textContent).not.toContain('pendente');
    expect(caixa.textContent).toContain('3 itens · 3 com resposta');
  });

  it('um pendente só, e falha mantém a janela', async () => {
    itens = itens.slice(1);
    api.finalizarInventario.mockRejectedValue(new Error('rede'));
    await abrir();
    await clicar('Finalizar');
    expect(janela().textContent).toContain('1 item ainda está pendente.');
    expect(janela().textContent).not.toContain('não salva');
    await clicar('Finalizar inventário', janela());
    expect(janela()).not.toBeNull();
  });

  it('não deixa finalizar enquanto algo grava', async () => {
    await abrir();
    api.atualizarItemInventario.mockReturnValue(new Promise(() => {}));
    await clicar('Encontrado', linha('Mesa'));
    expect(botao('Finalizar')!.disabled).toBe(true);
  });

  it('cancela só depois de confirmar', async () => {
    api.cancelarInventario.mockResolvedValue({});
    await abrir();
    await clicar('Cancelar inventário');
    await clicar('Voltar', janela());
    expect(api.cancelarInventario).not.toHaveBeenCalled();
    await clicar('Cancelar inventário');
    await clicar('Cancelar inventário', janela());
    expect(api.cancelarInventario).toHaveBeenCalledWith(1);
    expect(caixa.textContent).toContain('lista de inventários');
  });
});

describe('quem pode', () => {
  it.each(['Gestor', 'Usuário'])('%s só consulta', async (role) => {
    await abrir(role);
    expect(nomes()).toHaveLength(3);
    for (const b of ['Encontrado', 'Finalizar', 'Cancelar inventário', 'Observação'])
      expect(botao(b)).toBeUndefined();
  });

  it('Gerente confere', async () => {
    await abrir('Gerente');
    expect(botao('Encontrado')).toBeDefined();
    expect(botao('Finalizar')).toBeDefined();
  });

  it('sessão concluída é só consulta, com o selo', async () => {
    status = 'concluido';
    await abrir();
    expect(botao('Encontrado')).toBeUndefined();
    expect(botao('Finalizar')).toBeUndefined();
    expect(caixa.querySelector('header')!.textContent).toContain('Concluído');
  });

  it('erro de carga oferece a volta', async () => {
    api.getInventario.mockRejectedValue({ response: { data: { detail: 'Inventário sumiu' } } });
    await abrir();
    expect(caixa.textContent).toContain('Inventário sumiu');
    expect(caixa.querySelector('a[href="/inventarios"]')!.textContent).toContain(
      'Voltar para Inventários',
    );
  });
});
