import { act } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { montar } from '../test/montar';
import { clicar, digitar, escolher, seletor, temBotao, texto } from '../test/tela';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () =>
  Object.fromEntries(
    [
      'listPatrimonios',
      'listCategorias',
      'listSetores',
      'listUsuarios',
      'listTransferencias',
      'createTransferencia',
      'deleteTransferencia',
      'aprovarTransferencia',
      'rejeitarTransferencia',
      'efetivarTransferencia',
      'listBaixas',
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
import { PatrimoniosProvider } from '../context/PatrimoniosContext';
import { TransferenciasProvider } from '../context/TransferenciasContext';
import toast from 'react-hot-toast';
import * as controlapi from '../services/controlapi';
import type { Transferencia } from '../types/transferencias.types';
import Transferencias from './Transferencias';

const api = vi.mocked(controlapi) as unknown as Record<string, ReturnType<typeof vi.fn>>;

/** 25 pendentes. Setor 1 → 2 nas ímpares e 3 → 3 nas pares; responsável 1 → 2. */
const base = (id: number, resto: Partial<Transferencia> = {}): Transferencia => ({
  id,
  patrimonio_id: 1,
  setor_origem_id: id % 2 ? 1 : 3,
  setor_destino_id: id % 2 ? 2 : 3,
  responsavel_origem_id: 1,
  responsavel_destino_id: 2,
  solicitante_id: 1,
  efetivada: false,
  motivo: `Motivo ${id}`,
  data_transferencia: '2026-03-10T12:00:00Z',
  ...resto,
});
const muitas = Array.from({ length: 25 }, (_, i) => base(i + 1));
const FASES = [
  base(1),
  base(2, { aprovado_por: 1 }),
  base(3, { aprovado_por: 1, efetivada: true }),
  base(4, { motivo_rejeicao: 'Sala cheia' }),
];

let desmontar = () => {};
let local: ReturnType<typeof useLocation>;
function Espia() {
  local = useLocation();
  return null;
}
async function abrir(role = 'Administrador', busca = '', setor = '') {
  localStorage.setItem('id', '3');
  localStorage.setItem('role', role);
  localStorage.setItem('setor_id', setor);
  const auth = { token: 't', user: { id: 3, role, username: 'caio' } } as React.ContextType<
    typeof AuthContext
  >;
  desmontar = (
    await montar(
      <AuthContext.Provider value={auth}>
        <PatrimoniosProvider>
          <TransferenciasProvider>
            <BaixasProvider>
              <MemoryRouter initialEntries={[`/transferencias${busca}`]}>
                <Espia />
                <Routes>
                  <Route path="/transferencias" element={<Transferencias />} />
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

beforeEach(() => {
  vi.clearAllMocks();
  for (const f of Object.values(api)) f.mockReset().mockResolvedValue([]);
  api.listTransferencias.mockResolvedValue(muitas);
  api.listPatrimonios.mockResolvedValue([
    { id: 1, nome: 'Mesa', numero_serie: 'SN-1', setor_id: 1, status: 'ativo' },
  ]);
  api.listSetores.mockResolvedValue([
    { id: 1, nome: 'Oficina' },
    { id: 2, nome: 'Escritório' },
    { id: 3, nome: 'Galpão' },
  ]);
  api.listUsuarios.mockResolvedValue([
    { id: 1, username: 'ana', setor_id: 1 },
    { id: 2, username: 'beto', setor_id: 2 },
    { id: 3, username: 'caio', setor_id: 2 },
  ]);
});
afterEach(() => {
  desmontar();
  localStorage.clear();
});

describe('lista de transferências', () => {
  it('mostra as colunas e as linhas, a mais nova primeiro', async () => {
    await abrir();
    expect(
      [...document.querySelectorAll('th')].map((t) => t.textContent!.replace(/[↑↓↕]/g, '')),
    ).toEqual(['ID', 'Patrimônio', 'Setor', 'Responsável', 'Data', 'Status', 'Aprovador', 'Ações']);
    expect(ids().slice(0, 2)).toEqual(['#25', '#24']);
    const [primeira, segunda] = linhas().map((l) => l.textContent);
    expect(primeira).toContain('Mesa');
    expect(primeira).toContain('Oficina → Escritório');
    expect(primeira).toContain('ana → beto');
    expect(primeira).toContain('10/03/2026');
    expect(segunda).toContain('Galpão (não muda)');
  });

  it('lê e escreve filtro, ordem e página no endereço', async () => {
    await abrir('Administrador', '?setor=2&ordem=id&pagina=2');
    expect(ids()).toEqual(['#21', '#23', '#25']);
    await escolher('Status', 'Pendente');
    expect(local.search).toBe('?status=pendente&setor=2&ordem=id');
    expect(ids()[0]).toBe('#1');
  });

  it('outra pessoa rejeitou antes: aprovar vira recusa por extenso, e a linha muda', async () => {
    api.listTransferencias.mockResolvedValue(FASES);
    await abrir();
    await clicar('Aprovar transferência #1');
    // A API aceita aprovar uma rejeitada e devolve o pedido, ainda rejeitado.
    const rejeitada = base(1, { aprovado_por: 3, motivo_rejeicao: 'Sala cheia demais' });
    api.aprovarTransferencia.mockResolvedValue(rejeitada);
    api.listTransferencias.mockResolvedValue([rejeitada]);
    await clicar('Aprovar');
    expect(janela()).toContain('Esta transferência já foi rejeitada.');
    expect(toast.success).not.toHaveBeenCalled();
    expect(linhas()[0].textContent).toContain('Rejeitada');
  });

  it('gestor começa no setor dele; o endereço pode pedir todos', async () => {
    await abrir('Gestor', '', '2');
    expect(texto()).toContain('de 13');
    expect(temBotao('Limpar')).toBe(false);
    desmontar();
    await abrir('Gestor', '?setor=todos', '2');
    expect(texto()).toContain('de 25');
    await clicar('Limpar');
    expect(texto()).toContain('de 13');
  });

  it('usuário comum só vê as suas, e o endereço não muda isso', async () => {
    api.listTransferencias.mockResolvedValue([base(1), base(2, { responsavel_destino_id: 3 })]);
    await abrir('Usuário', '?responsavel=1');
    expect(ids()).toEqual(['#2']);
    await clicar('Mais filtros');
    expect(seletor('Responsável').disabled).toBe(true);
  });

  it('os números contam todas, com ou sem filtro', async () => {
    api.listTransferencias.mockResolvedValue(FASES);
    await abrir('Administrador', '?status=rejeitada');
    expect(ids()).toEqual(['#4']);
    const numeros = document.querySelector('dl[aria-label="Números"]')!.textContent;
    expect(numeros).toContain('Total4');
    expect(numeros).toContain('Pendentes1');
  });

  it('clicar na linha ou no nome abre os detalhes; na ação, não', async () => {
    await abrir();
    await clicar(linhas()[0]);
    expect(janela()).toContain('Transferência #25');
    await clicar('Fechar');
    await clicar('Mesa');
    expect(janela()).toContain('Transferência #25');
    await clicar('Fechar');
    await clicar('Aprovar transferência #25');
    expect(janela()).toContain('Aprovar transferência #25');
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
  });

  it('decidir pelos detalhes fecha um e abre o outro', async () => {
    await abrir();
    await clicar(linhas()[0]);
    await clicar('Rejeitar');
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(janela()).toContain('Rejeitar transferência #25');
  });

  it('aprovar muda a linha e o número de pendentes, sem carregar de novo a tela', async () => {
    api.listTransferencias.mockResolvedValue(FASES);
    api.aprovarTransferencia.mockResolvedValue(base(1, { aprovado_por: 3 }));
    await abrir();
    const pedidos = api.listTransferencias.mock.calls.length;
    await clicar('Aprovar transferência #1');
    await clicar('Aprovar');
    expect(janela()).toBe('');
    expect(linhas()[3].textContent).toContain('Aprovada');
    expect(document.querySelector('dl[aria-label="Números"]')!.textContent).toContain('Pendentes0');
    expect(api.listTransferencias).toHaveBeenCalledTimes(pedidos);
  });

  it('efetivar pergunta antes e atualiza os bens', async () => {
    api.listTransferencias.mockResolvedValue(FASES);
    api.efetivarTransferencia.mockResolvedValue(base(2, { aprovado_por: 1, efetivada: true }));
    await abrir();
    const pedidos = api.listPatrimonios.mock.calls.length;
    await clicar('Efetivar transferência #2');
    expect(janela()).toContain('O bem passa para o novo setor e responsável.');
    expect(api.efetivarTransferencia).not.toHaveBeenCalled();
    await clicar('Efetivar');
    expect(api.efetivarTransferencia).toHaveBeenCalledWith(2);
    expect(api.listPatrimonios.mock.calls.length).toBeGreaterThan(pedidos);
    expect(janela()).toBe('');
    expect(linhas()[2].textContent).toContain('Concluída');
  });

  it.each([
    ['Efetivar transferência #2', 'Efetivar', 'efetivarTransferencia'],
    ['Excluir transferência #1', 'Excluir transferência', 'deleteTransferencia'],
  ])('falha fica escrita na pergunta (%s)', async (acao, confirmar, chamada) => {
    api.listTransferencias.mockResolvedValue(FASES);
    api[chamada].mockRejectedValue({ response: { data: { detail: 'Não deu agora.' } } });
    await abrir();
    await clicar(acao);
    await clicar(confirmar);
    expect(janela()).toContain('Não deu agora.');
    expect(linhas()).toHaveLength(4);
  });

  it('excluir diz qual e tira da lista', async () => {
    await abrir();
    await clicar('Excluir transferência #25');
    expect(janela()).toContain('Excluir a transferência #25 de "Mesa"? Não dá para desfazer.');
    await clicar('Excluir transferência');
    expect(api.deleteTransferencia).toHaveBeenCalledWith(25);
    expect(ids()[0]).toBe('#24');
  });

  it('as ações seguem o perfil e a situação', async () => {
    const acoes = () =>
      linhas().map((l) =>
        [...l.querySelectorAll('td:last-child button')].map((x) =>
          x.getAttribute('aria-label')!.split(' ')[0],
        ),
      );
    api.listTransferencias.mockResolvedValue(FASES);
    await abrir('Administrador');
    expect(acoes()).toEqual([['Excluir'], [], ['Efetivar', 'Excluir'], ['Aprovar', 'Rejeitar', 'Excluir']]);
    desmontar();
    await abrir('Gestor', '?setor=todos', '2');
    expect(acoes()).toEqual([[], [], ['Efetivar'], ['Aprovar', 'Rejeitar']]);
    desmontar();
    api.listTransferencias.mockResolvedValue([base(4)]);
    await abrir('Gestor', '?setor=todos', '2');
    expect(acoes()).toEqual([[]]);
    desmontar();
    await abrir('Gerente');
    expect(acoes()).toEqual([[]]);
    expect(temBotao('Nova transferência')).toBe(true);
  });

  it('o Excel leva tudo o que está filtrado, não só a página', async () => {
    await abrir('Administrador', '?setor=2');
    await clicar('Exportar');
    const [dados] = vi.mocked(XLSX.utils.json_to_sheet).mock.calls[0] as [Record<string, unknown>[]];
    expect(dados).toHaveLength(13);
    expect(Object.keys(dados[0])).toHaveLength(15);
    expect(vi.mocked(XLSX.utils.book_append_sheet).mock.calls[0][2]).toBe('Transferencias');
    expect(vi.mocked(XLSX.writeFile).mock.calls[0][1]).toMatch(/^transferencias_\d{4}-\d\d-\d\d\.xlsx$/);
  });

  it('diz quando não há nada, com e sem filtro', async () => {
    await abrir();
    await digitar('Buscar por bem, setor ou motivo', 'nada disso');
    await act(async () => new Promise((r) => setTimeout(r, 350)));
    expect(texto()).toContain('Nenhuma transferência para mostrar com esses filtros.');
    desmontar();
    api.listTransferencias.mockResolvedValue([]);
    await abrir();
    expect(texto()).toContain('Nenhuma transferência para mostrar.');
  });

  it('erro ao carregar oferece tentar de novo', async () => {
    api.listTransferencias.mockRejectedValue({ response: { data: { detail: 'Fora do ar.' } } });
    await abrir();
    expect(texto()).toContain('Fora do ar.');
    api.listTransferencias.mockResolvedValue(muitas);
    await clicar('Tentar novamente');
    expect(linhas()).toHaveLength(10);
  });
});
