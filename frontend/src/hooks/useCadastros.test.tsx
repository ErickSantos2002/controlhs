import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../context/AuthContext';
import { montar } from '../test/montar';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/controlapi', () =>
  Object.fromEntries(
    [
      'listPatrimonios',
      'listCategorias',
      'listSetores',
      'listUsuarios',
      'createCategoria',
      'updateCategoria',
      'deleteCategoria',
      'createSetor',
      'updateSetor',
      'deleteSetor',
      'register',
      'updateUser',
    ].map((n) => [n, vi.fn()]),
  ),
);

import * as controlapi from '../services/controlapi';
import { PatrimoniosProvider, usePatrimonios } from '../context/PatrimoniosContext';
import { useCadastros } from './useCadastros';

const api = vi.mocked(controlapi) as unknown as Record<string, ReturnType<typeof vi.fn>>;
let dados: ReturnType<typeof usePatrimonios>;
let c: ReturnType<typeof useCadastros>;
let desmontar = () => {};

function Sonda() {
  dados = usePatrimonios();
  c = useCadastros();
  return null;
}

beforeEach(async () => {
  vi.resetAllMocks();
  api.listPatrimonios.mockResolvedValue([]);
  api.listCategorias.mockResolvedValue([{ id: 1, nome: 'Móveis' }]);
  api.listSetores.mockResolvedValue([{ id: 1, nome: 'Oficina' }]);
  api.listUsuarios.mockResolvedValue([{ id: 1, username: 'ana' }]);
  desmontar = (
    await montar(
      <AuthContext.Provider value={{ token: 't' } as React.ContextType<typeof AuthContext>}>
        <PatrimoniosProvider>
          <Sonda />
        </PatrimoniosProvider>
      </AuthContext.Provider>,
    )
  ).desmontar;
});
afterEach(() => desmontar());

describe('useCadastros', () => {
  it.each([
    ['categorias', 'criarCategoria', 'editarCategoria', 'excluirCategoria', 'createCategoria', 'updateCategoria', 'deleteCategoria'],
    ['setores', 'criarSetor', 'editarSetor', 'excluirSetor', 'createSetor', 'updateSetor', 'deleteSetor'],
  ] as const)('%s: criar, editar e excluir aparecem para todas as telas', async (lista, criar, editar, excluir, aCriar, aEditar, aExcluir) => {
    api[aCriar].mockResolvedValue({ id: 2, nome: 'Novo' });
    api[aEditar].mockResolvedValue({ id: 1, nome: 'Outro' });
    await act(() => c[criar]({ nome: 'Novo' }));
    await act(() => c[editar](1, { nome: 'Outro' }));
    expect(dados[lista].map((x) => x.nome)).toEqual(['Outro', 'Novo']);
    await act(() => c[excluir](1));
    expect(api[aExcluir]).toHaveBeenCalledWith(1);
    expect(dados[lista].map((x) => x.nome)).toEqual(['Novo']);
  });

  it('recusa sobe para quem chamou e não muda a lista', async () => {
    api.deleteSetor.mockRejectedValue(new Error('não'));
    await expect(c.excluirSetor(1)).rejects.toThrow('não');
    expect(dados.setores).toHaveLength(1);
    expect(dados.error).toBeNull();
  });

  it('criar usuário é uma gravação só, com o setor e o nome normalizado', async () => {
    api.register.mockResolvedValue({ id: 2, username: 'beto', setor_id: 1 });
    await act(() =>
      c.criarUsuario({ username: ' Beto ', password: 'segredo', role_name: 'Gestor', setor_id: 1, email: '' }),
    );
    expect(api.register).toHaveBeenCalledWith({
      username: 'beto',
      password: 'segredo',
      role_name: 'Gestor',
      setor_id: 1,
      email: null,
    });
    expect(api.updateUser).not.toHaveBeenCalled();
    expect(dados.usuarios.map((u) => u.username)).toEqual(['ana', 'beto']);
  });

  it('tirar o setor manda 0; e-mail omitido continua omitido', async () => {
    api.updateUser.mockResolvedValue({ id: 1, username: 'ana', setor_id: null });
    await act(() => c.editarUsuario(1, { username: 'ANA ', role_name: 'Gestor', setor_id: null }));
    expect(api.updateUser).toHaveBeenCalledWith(1, { username: 'ana', role_name: 'Gestor', setor_id: 0 });
  });

  it('redefinir senha manda só a senha', async () => {
    api.updateUser.mockResolvedValue({ id: 1, username: 'ana' });
    await act(() => c.redefinirSenha(1, 'segredo'));
    expect(api.updateUser).toHaveBeenCalledWith(1, { password: 'segredo' });
  });
});
