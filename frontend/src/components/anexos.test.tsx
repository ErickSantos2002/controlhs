import { act, useState } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import toast from 'react-hot-toast';
import { assentar, montar } from '../test/montar';
import { botao, clicar, digitar, escolher, temBotao, texto } from '../test/tela';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () => ({
  listAnexos: vi.fn(),
  uploadAnexo: vi.fn(),
  deleteAnexo: vi.fn(),
  downloadAnexo: vi.fn(),
}));
vi.mock('../context/PatrimoniosContext', () => ({
  usePatrimonios: () => ({ usuarios: [{ id: 1, username: 'fulano' }] }),
}));

import type { Anexo } from '../types/anexos.types';
import * as controlapi from '../services/controlapi';
import { AnexosSection } from './AnexosSection';

const api = vi.mocked(controlapi);
const anexo = (id: number, nome: string, extra = {}) => ({
  id,
  patrimonio_id: 1,
  baixa_id: null,
  tipo: 'nota_fiscal',
  caminho_arquivo: `uploads/anexos/${nome}`,
  descricao: 'Compra da mesa',
  enviado_por: 1,
  criado_em: '2026-03-10T12:00:00',
  ...extra,
});
let desmontar = () => {};
const abrir = async (props: { patrimonioId?: number; baixaId?: number } = { patrimonioId: 1 }) => {
  desmontar = (await montar(<AnexosSection {...props} />)).desmontar;
};
const arquivo = (nome = 'nota.pdf', tamanho = 100) => {
  const f = new File(['x'], nome);
  Object.defineProperty(f, 'size', { value: tamanho });
  return f;
};
async function escolherArquivo(f: File) {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(input, 'files', { value: [f], configurable: true });
  await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })));
}

beforeEach(() => {
  vi.resetAllMocks();
  api.listAnexos.mockResolvedValue([anexo(1, 'mesa.pdf')]);
});
afterEach(() => desmontar());

describe('anexos', () => {
  it('pede só os do bem e mostra nome, tipo, descrição e quem enviou', async () => {
    await abrir();
    expect(api.listAnexos).toHaveBeenCalledWith({ patrimonio_id: 1 });
    for (const t of ['1 anexo', 'mesa.pdf', 'Nota fiscal', 'Compra da mesa', 'fulano', '10/03/2026'])
      expect(texto()).toContain(t);
  });

  it('na baixa, pede só os da baixa', async () => {
    await abrir({ baixaId: 8 });
    expect(api.listAnexos).toHaveBeenCalledWith({ baixa_id: 8 });
  });

  it('sem anexo, diz que não há', async () => {
    api.listAnexos.mockResolvedValue([]);
    await abrir();
    expect(texto()).toContain('Nenhum anexo');
  });

  it('falha ao listar mostra o erro, não "Nenhum anexo", e dá para tentar de novo', async () => {
    api.listAnexos.mockRejectedValueOnce(new Error('caiu'));
    await abrir();
    expect(texto()).toContain('Não foi possível carregar os anexos.');
    expect(texto()).not.toContain('Nenhum anexo');
    await clicar('Tentar novamente');
    expect(texto()).toContain('mesa.pdf');
  });

  it('resposta atrasada de outro bem não substitui a lista', async () => {
    let soltar!: (v: Anexo[]) => void;
    api.listAnexos.mockReturnValueOnce(new Promise((r) => (soltar = r)));
    api.listAnexos.mockResolvedValueOnce([anexo(2, 'do-bem-2.pdf')]);
    let trocar!: (id: number) => void;
    function Raiz() {
      const [id, setId] = useState(1);
      trocar = setId;
      return <AnexosSection patrimonioId={id} />;
    }
    desmontar = (await montar(<Raiz />)).desmontar;
    await act(async () => trocar(2));
    await assentar();
    await act(async () => soltar([anexo(1, 'do-bem-1.pdf')]));
    await assentar();
    expect(texto()).toContain('do-bem-2.pdf');
    expect(texto()).not.toContain('do-bem-1.pdf');
  });

  it('envia arquivo, tipo, descrição e bem, e mostra na lista', async () => {
    api.uploadAnexo.mockResolvedValue(anexo(9, 'laudo.pdf', { tipo: 'laudo' }));
    await abrir();
    await clicar('Adicionar anexo');
    expect(botao('Enviar').disabled).toBe(true);
    const f = arquivo('laudo.pdf');
    await escolherArquivo(f);
    await escolher('Tipo', 'Laudo técnico');
    await digitar('Descrição', '  do fabricante ');
    await clicar('Enviar');
    const dados = api.uploadAnexo.mock.calls[0][0];
    expect((dados.get('file') as File).name).toBe('laudo.pdf');
    expect(dados.get('tipo')).toBe('laudo');
    expect(dados.get('descricao')).toBe('do fabricante');
    expect(dados.get('patrimonio_id')).toBe('1');
    expect(dados.has('baixa_id')).toBe(false);
    expect(texto()).toContain('2 anexos');
    expect(texto()).toContain('laudo.pdf');
    expect(temBotao('Enviar')).toBe(false);
  });

  it('falha no envio mostra o motivo da API e mantém o arquivo', async () => {
    api.uploadAnexo.mockRejectedValue(
      Object.assign(new Error('Request failed with status code 400'), {
        response: { data: { detail: 'Arquivo vazio' } },
      }),
    );
    await abrir();
    await clicar('Adicionar anexo');
    await escolherArquivo(arquivo());
    await clicar('Enviar');
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Arquivo vazio');
    expect(texto()).toContain('nota.pdf');
  });

  it.each([
    ['acima de 10 MB', arquivo('grande.pdf', 11 * 1024 * 1024), 'Arquivo muito grande'],
    ['de tipo não aceito', arquivo('programa.exe'), 'Tipo não permitido'],
  ])('arquivo %s é recusado antes de enviar', async (_, f, mensagem) => {
    await abrir();
    await clicar('Adicionar anexo');
    await escolherArquivo(f);
    expect(texto()).toContain(mensagem);
    expect(botao('Enviar').disabled).toBe(true);
  });

  it('excluir pede confirmação e tira da lista', async () => {
    api.deleteAnexo.mockResolvedValue(undefined);
    await abrir();
    await clicar('Excluir mesa.pdf');
    expect(api.deleteAnexo).not.toHaveBeenCalled();
    await clicar('Excluir anexo');
    expect(api.deleteAnexo).toHaveBeenCalledWith(1);
    expect(texto()).toContain('Nenhum anexo');
  });

  it('falha ao excluir ou baixar avisa e mantém o anexo', async () => {
    api.deleteAnexo.mockRejectedValue(new Error('x'));
    api.downloadAnexo.mockRejectedValue(new Error('x'));
    await abrir();
    await clicar('Baixar mesa.pdf');
    expect(api.downloadAnexo).toHaveBeenCalledWith(1, 'mesa.pdf');
    expect(toast.error).toHaveBeenCalledWith('Não foi possível baixar o arquivo.');
    await clicar('Excluir mesa.pdf');
    await clicar('Excluir anexo');
    expect(toast.error).toHaveBeenCalledWith('Não foi possível excluir o anexo.');
    expect(texto()).toContain('1 anexo');
  });

  it('dá para escolher o arquivo pelo teclado', async () => {
    await abrir();
    await clicar('Adicionar anexo');
    const abriu = vi.fn();
    document.querySelector<HTMLInputElement>('input[type="file"]')!.click = abriu;
    expect(botao('Escolher arquivo').tabIndex).toBe(0);
    await clicar('Escolher arquivo');
    expect(abriu).toHaveBeenCalledTimes(1);
    await escolherArquivo(arquivo());
    expect(temBotao('Escolher arquivo')).toBe(false);
  });
});
