import { act } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';
import { assentar, montar } from '../test/montar';
import { botao, campo, clicar, digitar, escolher, seletor, temBotao, texto } from '../test/tela';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () => ({
  listPatrimonios: vi.fn(),
  listCategorias: vi.fn(),
  listSetores: vi.fn(),
  listUsuarios: vi.fn(),
  createPatrimonio: vi.fn(),
  updatePatrimonio: vi.fn(),
  deletePatrimonio: vi.fn(),
}));
vi.mock('../lib/etiqueta', () => ({ baixarEtiqueta: vi.fn(async () => {}) }));
vi.mock('../context/TransferenciasContext', () => ({
  useTransferencias: () => ({ transferencias: [], refreshData: vi.fn() }),
}));
vi.mock('../context/BaixasContext', () => ({ useBaixas: () => ({ refreshData: vi.fn() }) }));
vi.mock('xlsx', () => ({
  utils: { json_to_sheet: vi.fn(() => ({})), book_new: vi.fn(() => ({})), book_append_sheet: vi.fn() },
  writeFile: vi.fn(),
}));

import * as XLSX from 'xlsx';
import { PatrimoniosProvider } from '../context/PatrimoniosContext';
import { baixarEtiqueta } from '../lib/etiqueta';
import * as controlapi from '../services/controlapi';
import type { Patrimonio } from '../types/patrimonios.types';
import Patrimonios from './Patrimonios';

const api = vi.mocked(controlapi);

/** 45 bens: setor 1 ou 2 alternados, responsável 1 a 3, valores crescentes. */
const bens: Patrimonio[] = Array.from({ length: 45 }, (_, i) => ({
  id: i + 1,
  nome: `Bem ${String(i + 1).padStart(2, '0')}`,
  numero_serie: `SN-${i + 1}`,
  categoria_id: 1,
  setor_id: (i % 2) + 1,
  responsavel_id: (i % 3) + 1,
  data_aquisicao: '2024-01-10',
  valor_aquisicao: 200,
  valor_atual: 100 + i,
  status: i === 0 ? 'baixado' : 'ativo',
}));

let desmontar = () => {};
let ir: NavigateFunction;
let local: ReturnType<typeof useLocation>;
function Espia() {
  ir = useNavigate();
  local = useLocation();
  return null;
}
const endereco = () => local.pathname + local.search;

async function abrir(role = 'Administrador', busca = '', setor = '') {
  localStorage.setItem('setor_id', setor);
  const auth = { token: 't', user: { id: 3, role, username: 'x' } } as React.ContextType<
    typeof AuthContext
  >;
  desmontar = (
    await montar(
      <AuthContext.Provider value={auth}>
        <PatrimoniosProvider>
          <MemoryRouter initialEntries={['/antes', `/patrimonios${busca}`]} initialIndex={1}>
            <Espia />
            <Routes>
              <Route path="/patrimonios" element={<Patrimonios />} />
              <Route path="*" element={<p>outra pagina</p>} />
            </Routes>
          </MemoryRouter>
        </PatrimoniosProvider>
      </AuthContext.Provider>,
    )
  ).desmontar;
}
const linhas = () => [...document.querySelectorAll('tbody tr')];
const nomes = () => linhas().map((l) => l.querySelector('a')?.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  api.listPatrimonios.mockReset().mockResolvedValue(bens);
  api.listCategorias.mockResolvedValue([{ id: 1, nome: 'Móveis' }]);
  api.listSetores.mockResolvedValue([
    { id: 1, nome: 'Oficina' },
    { id: 2, nome: 'Escritório' },
  ]);
  api.listUsuarios.mockResolvedValue([
    { id: 1, username: 'ana' },
    { id: 2, username: 'beto' },
    { id: 3, username: 'caio' },
  ]);
});
afterEach(() => {
  desmontar();
  localStorage.clear();
});

describe('lista de patrimônios', () => {
  it('mostra as colunas e as linhas, de 10 em 10', async () => {
    await abrir();
    expect([...document.querySelectorAll('th')].map((t) => t.textContent!.replace(/[↑↓↕]/g, ''))).toEqual([
      'ID', 'Nome', 'Categoria', 'Responsável', 'Setor', 'Aquisição', 'Valor atual', 'Depreciação', 'Status', 'Ações',
    ]);
    expect(linhas()).toHaveLength(10);
    const primeira = linhas()[0].textContent!;
    for (const t of ['#0001', 'Bem 01', 'SN-1', 'Móveis', 'ana', 'Oficina', '10/01/2024', 'Baixado'])
      expect(primeira).toContain(t);
    expect(texto()).toContain('Mostrando 1 a 10 de 45 bens');
  });

  it('o nome é um link; a linha abre o bem e leva o endereço da lista', async () => {
    await abrir('Administrador', '?setor=2');
    expect(linhas()[0].querySelector('a')!.getAttribute('href')).toBe('/patrimonios/2');
    await clicar(linhas()[0].querySelectorAll('td')[2]);
    expect(endereco()).toBe('/patrimonios/2');
    expect(local.state).toEqual({ lista: '/patrimonios?setor=2' });
    await act(async () => ir(-1));
    await assentar();
    expect(endereco()).toBe('/patrimonios?setor=2');
    await clicar(linhas()[0].querySelector('a')!);
    expect(local.state).toEqual({ lista: '/patrimonios?setor=2' });
    // Uma entrada só no histórico: o clique no link não vale também pela linha.
    await act(async () => ir(-1));
    expect(endereco()).toBe('/patrimonios?setor=2');
  });

  it('as ações da linha não abrem o bem', async () => {
    await abrir();
    await clicar('Etiqueta de Bem 01');
    expect(baixarEtiqueta).toHaveBeenCalledWith(bens[0]);
    await clicar('Editar Bem 01');
    expect(campo('Nome *').value).toBe('Bem 01');
    await clicar('Cancelar');
    await clicar('Excluir Bem 01');
    expect(texto()).toContain('Excluir "Bem 01" (#0001)?');
    expect(endereco()).toBe('/patrimonios');
  });

  it('lê os filtros do endereço e escreve neles, sem empilhar no histórico', async () => {
    await abrir('Administrador', '?setor=2');
    expect(texto()).toContain('de 22 bens');
    await escolher('Setor', 'Oficina');
    await escolher('Status', 'Baixado');
    expect(endereco()).toBe('/patrimonios?setor=1&status=baixado');
    expect(nomes()).toEqual(['Bem 01']);
    await act(async () => ir(-1));
    expect(endereco()).toBe('/antes');
  });

  it('busca por ID da etiqueta', async () => {
    await abrir();
    await digitar('Buscar por ID, nome, descrição ou série', '0044');
    await vi.waitFor(() => expect(endereco()).toBe('/patrimonios?busca=0044'));
    expect(nomes()).toEqual(['Bem 44']);
  });

  it('gestor começa no setor dele, e Limpar volta a ele', async () => {
    await abrir('Gestor', '', '2');
    expect(endereco()).toBe('/patrimonios');
    expect(texto()).toContain('de 22 bens');
    expect(temBotao('Limpar')).toBe(false);
    await escolher('Setor', 'Todos os setores');
    expect(texto()).toContain('de 45 bens');
    await clicar('Limpar');
    expect(endereco()).toBe('/patrimonios');
    expect(texto()).toContain('de 22 bens');
  });

  it('usuário comum vê só os seus, com o responsável travado', async () => {
    await abrir('Usuário', '?responsavel=1');
    expect(texto()).toContain('de 15 bens');
    await clicar('Mais filtros');
    const responsavel = seletor('Responsável');
    expect(responsavel.disabled).toBe(true);
    expect(responsavel.textContent).toContain('caio');
  });

  it('filtros a mais: responsável, período e personalizados, com contagem', async () => {
    await abrir('Administrador', '?responsavel=1&de=2024-01-01&especial=em_alta');
    await clicar('Mais filtros (3)');
    expect(campo('Adquirido de').value).toBe('2024-01-01');
    expect(seletor('Personalizado').textContent).toContain('Com alto valor residual');
    await digitar('Adquirido de', '2025-01-01');
    expect(texto()).toContain('Nenhum patrimônio para mostrar com esses filtros.');
  });

  it('filtrar na página 5 volta à primeira; página além do fim mostra a última', async () => {
    await abrir('Administrador', '?pagina=99');
    expect(texto()).toContain('Mostrando 41 a 45 de 45 bens');
    await escolher('Status', 'Baixado');
    expect(endereco()).toBe('/patrimonios?status=baixado');
    expect(nomes()).toEqual(['Bem 01']);
  });

  it('página e ordem ficam no endereço; ordenar volta à primeira página', async () => {
    await abrir();
    await clicar('2');
    expect(endereco()).toBe('/patrimonios?pagina=2');
    expect(nomes()[0]).toBe('Bem 11');
    const ordenar = () => clicar(document.querySelectorAll('th')[1].querySelector('button')!);
    await ordenar();
    expect(endereco()).toBe('/patrimonios?ordem=nome');
    await ordenar();
    expect(endereco()).toBe('/patrimonios?ordem=-nome');
    expect(nomes()[0]).toBe('Bem 45');
    await escolher('Setor', 'Escritório');
    expect(endereco()).toBe('/patrimonios?setor=2&ordem=-nome');
  });

  it('os números seguem o filtro', async () => {
    await abrir('Administrador', '?status=baixado');
    const numeros = document.querySelector('[aria-label="Totais"]')!.textContent!;
    expect(numeros).toMatch(/Bens1/);
    expect(numeros).toMatch(/Valor atualR\$\s100,00/);
    expect(numeros).toMatch(/DepreciaçãoR\$\s100,00/);
  });

  it('exporta tudo o que está filtrado, não só a página', async () => {
    await abrir('Administrador', '?setor=1');
    await clicar('Exportar');
    const dados = vi.mocked(XLSX.utils.json_to_sheet).mock.calls[0][0] as Record<string, string>[];
    expect(dados).toHaveLength(23);
    expect(Object.keys(dados[0])).toEqual([
      'ID', 'Nome', 'Número de Série', 'Categoria', 'Setor', 'Responsável', 'Data Aquisição',
      'Valor Aquisição', 'Valor Atual', 'Depreciação', 'Status',
    ]);
    expect(dados[0]).toMatchObject({ ID: '0001', 'Data Aquisição': '10/01/2024', Status: 'Baixado' });
    expect(vi.mocked(XLSX.utils.book_append_sheet).mock.calls[0][2]).toBe('Patrimônios');
    expect(vi.mocked(XLSX.writeFile).mock.calls[0][1]).toMatch(/^patrimonios_\d{4}-\d\d-\d\d\.xlsx$/);
  });

  it.each([
    ['Administrador', true, true, true],
    ['Gestor', true, true, false],
    ['Gerente', false, true, false],
    ['Usuário', false, false, false],
  ])('ações de %s', async (perfil, criar, editar, excluir) => {
    await abrir(perfil);
    expect(temBotao('Novo patrimônio')).toBe(criar);
    expect(!!document.querySelector('[aria-label^="Editar "]')).toBe(editar);
    expect(!!document.querySelector('[aria-label^="Excluir "]')).toBe(excluir);
    expect(!!document.querySelector('[aria-label^="Etiqueta de "]')).toBe(true);
  });

  it('vazio com filtro oferece Limpar; sem nenhum bem, não', async () => {
    await abrir('Administrador', '?busca=zzz');
    expect(texto()).toContain('Nenhum patrimônio para mostrar com esses filtros.');
    expect(botao('Exportar').disabled).toBe(true);
    await clicar('Limpar');
    expect(linhas()).toHaveLength(10);
    desmontar();
    api.listPatrimonios.mockResolvedValue([]);
    await abrir();
    expect(texto()).toContain('Nenhum patrimônio para mostrar.');
    expect(temBotao('Limpar')).toBe(false);
  });

  it('erro na primeira carga oferece tentar de novo', async () => {
    api.listPatrimonios.mockRejectedValueOnce({ response: { data: { detail: 'Caiu' } } });
    await abrir();
    expect(texto()).toContain('Caiu');
    expect(texto()).not.toContain('Nenhum patrimônio');
    await clicar('Tentar novamente');
    expect(linhas()).toHaveLength(10);
  });

  it('falha ao atualizar mantém a lista e avisa', async () => {
    await abrir();
    api.listPatrimonios.mockRejectedValueOnce(new Error('rede'));
    await clicar('Atualizar');
    expect(linhas()).toHaveLength(10);
    expect(toast.error).toHaveBeenCalledTimes(1);
  });
});
