import { useMemo } from 'react';
import { usePatrimonios } from '../context/PatrimoniosContext';
import {
  createCategoria,
  createSetor,
  deleteCategoria,
  deleteSetor,
  register,
  updateCategoria,
  updateSetor,
  updateUser,
} from '../services/controlapi';
import type {
  Categoria,
  CategoriaCreate,
  Setor,
  SetorCreate,
  Usuario,
  UsuarioCreate,
  UsuarioUpdate,
} from '../types/cadastros.types';

const trocar = <T extends { id: number }>(lista: T[], novo: T) =>
  lista.map((x) => (x.id === novo.id ? novo : x));
const tirar = <T extends { id: number }>(lista: T[], id: number) => lista.filter((x) => x.id !== id);
const nomeDeUsuario = (nome: string) => nome.trim().toLowerCase();

/**
 * Grava categorias, setores e usuários na lista que todas as telas leem
 * (`usePatrimonios`). Falha sobe para quem chamou.
 */
export function useCadastros() {
  const { aplicarCadastros } = usePatrimonios();
  return useMemo(
    () => ({
      async criarCategoria(dados: CategoriaCreate) {
        const nova: Categoria = await createCategoria(dados);
        aplicarCadastros((c) => ({ ...c, categorias: [...c.categorias, nova] }));
      },
      async editarCategoria(id: number, dados: CategoriaCreate) {
        const nova: Categoria = await updateCategoria(id, dados);
        aplicarCadastros((c) => ({ ...c, categorias: trocar(c.categorias, nova) }));
      },
      async excluirCategoria(id: number) {
        await deleteCategoria(id);
        aplicarCadastros((c) => ({ ...c, categorias: tirar(c.categorias, id) }));
      },

      async criarSetor(dados: SetorCreate) {
        const novo: Setor = await createSetor(dados);
        aplicarCadastros((c) => ({ ...c, setores: [...c.setores, novo] }));
      },
      async editarSetor(id: number, dados: SetorCreate) {
        const novo: Setor = await updateSetor(id, dados);
        aplicarCadastros((c) => ({ ...c, setores: trocar(c.setores, novo) }));
      },
      async excluirSetor(id: number) {
        await deleteSetor(id);
        aplicarCadastros((c) => ({ ...c, setores: tirar(c.setores, id) }));
      },

      async criarUsuario(dados: UsuarioCreate) {
        const novo: Usuario = await register({
          ...dados,
          username: nomeDeUsuario(dados.username),
          email: dados.email?.trim() || null,
        });
        aplicarCadastros((c) => ({ ...c, usuarios: [...c.usuarios, novo] }));
      },
      /** Só o que vier em `dados` muda. */
      async editarUsuario(id: number, dados: UsuarioUpdate) {
        const novo: Usuario = await updateUser(id, {
          ...dados,
          ...(dados.username !== undefined && { username: nomeDeUsuario(dados.username) }),
          // Para a API, nulo é "não mexer"; zero é que tira o setor.
          ...('setor_id' in dados && { setor_id: dados.setor_id || 0 }),
        });
        aplicarCadastros((c) => ({ ...c, usuarios: trocar(c.usuarios, novo) }));
      },
      async redefinirSenha(id: number, senha: string) {
        await updateUser(id, { password: senha });
      },
    }),
    [aplicarCadastros],
  );
}
