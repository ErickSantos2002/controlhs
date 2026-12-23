import { act } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { montar } from '../test/montar';
import { botao, clicar, digitar, escolher, temBotao, texto } from '../test/tela';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () =>
  Object.fromEntries(
    [
      'listPatrimonios',
      'listCategorias',
      'listSetores',
      'listUsuarios',
      'listTransferencias',
      'listBaixas',
      'createBaixa',
      'aprovarBaixa',
      'rejeitarBaixa',
      'listAnexos',
      'createLog',
    ].map((n) => [n, vi.fn()]),
  ),
);
vi.mock('xlsx', () => ({
  utils: { json_to_sheet: vi.fn(() => ({})), book_new: vi.fn(() => ({})), book_append_sheet: vi.fn() },
  writeFile: vi.fn(),
}));

import * as XLSX from 'xlsx';
import { BaixasProvider } from '../context/BaixasContext';
import { PatrimoniosProvider, usePatrimonios } from '../context/PatrimoniosContext';
import { TransferenciasProvider } from '../context/TransferenciasContext';
import * as controlapi from '../services/controlapi';
import type { Baixa } from '../types/baixas.types';
import Baixas from './Baixas';

const api = vi.mocked(controlapi) as unknown as Record<string, ReturnType<typeof vi.fn>>;

const base = (id: number, resto: Partial<Baixa> = {}): Baixa => ({
  id,
  patrimonio_id: 1,
  tipo: id % 2 ? 'perda' : 'venda',
  motivo: `Motivo ${id}`,
  ...resto,
});
/** 25 pendentes: ímpares por perda, pares por venda. */
const muitas = Array.from({ length: 25 }, (_, i) => base(i + 1));
const FASES = [base(1), base(2, { aprovado_por: 1 }), base(3, { rejeitado_por: 2 })];

let desmontar = () => {};
let local: ReturnType<typeof useLocation>;
let bens: ReturnType<typeof usePatrimonios>;
function Espia() {
  local = useLocation();
  bens = usePatrimonios();
  return null;
}
async function abrir(role = 'Administrador', busca = '') {
  localStorage.setItem('id', '3');
  localStorage.setItem('role', role);
  const auth = { token: 't', user: { id: 3, role, username: 'caio' } } as React.ContextType<
    typeof AuthContext
  >;
  desmontar = (
    await montar(
      <AuthContext.Provider value={auth}>
        <PatrimoniosProvider>
          <TransferenciasProvider>
            <BaixasProvider>
              <MemoryRouter initialEntries={[`/baixas${busca}`]}>
                <Espia />
                <Routes>
                  <Route path="/baixas" element={<Baixas />} />
                </Routes>
              </MemoryRouter>
            </BaixasProvider>
          </TransferenciasProvider>
        </PatrimoniosProvider>
      </AuthContext.Provider>,
    )
  ).desmontar;
}
const linhas = () => [...document.querySelectorAll('tbody tr')];
const ids = () => linhas().map((l) => l.querySelector('td')!.textContent);
const janela = () => document.querySelector('[role="dialog"]')?.textContent ?? '';
const numeros = () => document.querySelector('dl[aria-label="Números"]')!.textContent;

beforeEach(() => {
  vi.clearAllMocks();
  for (const f of Object.values(api)) f.mockReset().mockResolvedValue([]);
  api.listBaixas.mockResolvedValue(muitas);
  api.listPatrimonios.mockResolvedValue([{ id: 1, nome: 'Mesa', status: 'ativo' }]);
  api.listUsuarios.mockResolvedValue([
    { id: 1, username: 'ana' },
    { id: 2, username: 'beto' },
  ]);
});
afterEach(() => {
  desmontar();
  localStorage.clear();
});

describe('lista de baixas', () => {
  it('mostra as colunas, as linhas e quem decidiu, a mais nova primeiro', async () => {
    api.listBaixas.mockResolvedValue(FASES);
    await abrir();
    expect(
      [...document.querySelectorAll('th')].map((t) => t.textContent!.replace(/[↑↓↕]/g, '')),
    ).toEqual(['ID', 'Patrimônio', 'Tipo', 'Status', 'Decidida por', 'Ações']);
    expect(ids()).toEqual(['#3', '#2', '#1']);
    const [rejeitada, aprovada] = linhas().map((l) => l.textContent);
    expect(rejeitada).toContain('Rejeitada');
    expect(rejeitada).toContain('beto');
    expect(aprovada).toContain('Venda');
    expect(aprovada).toContain('ana');
    expect(numeros()).toContain('Total3');
    expect(numeros()).toContain('Pendentes1');
  });

  it('lê e escreve filtro, ordem e página no endereço; filtrar volta à primeira', async () => {
    await abrir('Administrador', '?ordem=id&pagina=3');
    expect(ids()[0]).toBe('#21');
    await escolher('Tipo', 'Venda');
    expect(local.search).toBe('?tipo=venda&ordem=id');
    expect(ids()[0]).toBe('#2');
    expect(numeros()).toContain('Total25');
    // Limpar tira os filtros e mantém a ordem.
    await clicar('Limpar');
    expect(local.search).toBe('?ordem=id');
    expect(ids()[0]).toBe('#1');
  });

  it('aprovar pela lista passa pela janela e marca o bem em Patrimônios', async () => {
    api.listBaixas.mockResolvedValue(FASES);
    await abrir();
    await clicar('Aprovar baixa #1');
    expect(api.aprovarBaixa).not.toHaveBeenCalled();
    api.aprovarBaixa.mockResolvedValue(base(1, { aprovado_por: 1 }));
    api.listPatrimonios.mockResolvedValue([{ id: 1, nome: 'Mesa', status: 'baixado' }]);
    await clicar('Aprovar');
    expect(janela()).toBe('');
    expect(linhas()[2].textContent).toContain('Aprovada');
    expect(bens.patrimonios[0].status).toBe('baixado');
  });

  it('rejeitar pela lista pede o motivo', async () => {
    api.rejeitarBaixa.mockResolvedValue(base(25, { rejeitado_por: 2, motivo_rejeicao: 'x' }));
    await abrir();
    await clicar('Rejeitar baixa #25');
    await digitar('Motivo da rejeição', 'Ainda tem conserto');
    await clicar('Rejeitar');
    expect(api.rejeitarBaixa).toHaveBeenCalledWith(25, { motivo_rejeicao: 'Ainda tem conserto' });
    expect(linhas()[0].textContent).toContain('Rejeitada');
  });

  it('decidir pelos detalhes fecha um e abre o outro', async () => {
    await abrir();
    await clicar(linhas()[0]);
    expect(janela()).toContain('Baixa #25');
    await clicar('Rejeitar');
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(janela()).toContain('Rejeitar baixa #25');
  });

  it.each([
    ['Administrador', true, true],
    ['Gerente', true, false],
    ['Gestor', false, false],
    ['Usuário', false, false],
  ])('%s: cria %s, decide %s', async (role, cria, decide) => {
    await abrir(role);
    expect(linhas()).toHaveLength(10);
    expect(temBotao('Nova baixa')).toBe(cria);
    expect(temBotao('Aprovar baixa #25')).toBe(decide);
    await clicar('Mesa');
    expect(temBotao('Rejeitar')).toBe(decide);
  });

  it('motivo comprido e sem espaço quebra a linha na janela', async () => {
    const motivo = 'x'.repeat(300);
    api.listBaixas.mockResolvedValue([base(1, { motivo })]);
    await abrir();
    await clicar(linhas()[0]);
    const lugar = [...document.querySelectorAll('dd')].find((d) => d.textContent === motivo)!;
    expect(lugar.className).toContain('break-words');
    expect(lugar.className).toContain('min-w-0');
  });

  it('o Excel leva tudo o que está filtrado, não só a página', async () => {
    await abrir('Administrador', '?tipo=perda');
    await clicar('Exportar');
    const [dados] = vi.mocked(XLSX.utils.json_to_sheet).mock.calls[0] as [Record<string, unknown>[]];
    expect(dados).toHaveLength(13);
    expect(Object.keys(dados[0])).toHaveLength(6);
    expect(vi.mocked(XLSX.utils.book_append_sheet).mock.calls[0][2]).toBe('Baixas');
    expect(vi.mocked(XLSX.writeFile).mock.calls[0][1]).toMatch(/^baixas_\d{4}-\d\d-\d\d\.xlsx$/);
  });

  it('diz quando não há nada, com e sem filtro', async () => {
    await abrir();
    await digitar('Buscar por bem, série ou motivo', 'nada disso');
    await act(async () => new Promise((r) => setTimeout(r, 350)));
    expect(texto()).toContain('Nenhuma baixa para mostrar com esses filtros.');
    desmontar();
    api.listBaixas.mockResolvedValue([]);
    await abrir();
    expect(texto()).toContain('Nenhuma baixa para mostrar.');
    expect(botao('Exportar').disabled).toBe(true);
  });

  it('erro ao carregar oferece tentar de novo', async () => {
    api.listBaixas.mockRejectedValue({ response: { data: { detail: 'Fora do ar.' } } });
    await abrir();
    expect(texto()).toContain('Fora do ar.');
    api.listBaixas.mockResolvedValue(muitas);
    await clicar('Tentar novamente');
    expect(linhas()).toHaveLength(10);
  });
});
