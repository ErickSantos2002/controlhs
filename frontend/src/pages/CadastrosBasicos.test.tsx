import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import toast from 'react-hot-toast';
import { MemoryRouter, useLocation } from 'react-router-dom';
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
      'listTransferencias',
      'listInventarios',
      'listarEmailsUsuarios',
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

import { InventarioProvider } from '../context/InventarioContext';
import { PatrimoniosProvider, usePatrimonios } from '../context/PatrimoniosContext';
import { TransferenciasProvider } from '../context/TransferenciasContext';
import * as controlapi from '../services/controlapi';
import CadastrosBasicos from './CadastrosBasicos';

const api = vi.mocked(controlapi) as unknown as Record<string, ReturnType<typeof vi.fn>>;
const recusa = (status: number, detail: unknown) => ({ response: { status, data: { detail } } });
const quando = (dia: number) => new Date(2026, 0, dia, 12).toISOString();

let desmontar = () => {};
let local: ReturnType<typeof useLocation>;
let dados: ReturnType<typeof usePatrimonios>;
function Espia() {
  local = useLocation();
  dados = usePatrimonios();
  return null;
}
async function abrir(role = 'Administrador', busca = '') {
  const auth = { token: 't', user: { id: 1, role, username: 'ana' } } as React.ContextType<
    typeof AuthContext
  >;
  desmontar = (
    await montar(
      <AuthContext.Provider value={auth}>
        <PatrimoniosProvider>
          <TransferenciasProvider>
            <InventarioProvider>
              <MemoryRouter initialEntries={[`/cadastros${busca}`]}>
                <Espia />
                <CadastrosBasicos />
              </MemoryRouter>
            </InventarioProvider>
          </TransferenciasProvider>
        </PatrimoniosProvider>
      </AuthContext.Provider>,
    )
  ).desmontar;
}
const aba = (nome: string) =>
  [...document.querySelectorAll('[role="tab"]')].find((t) => t.textContent === nome)!;
const abas = () => [...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent);
const ids = () => [...document.querySelectorAll('tbody tr')].map((l) => l.querySelector('td')!.textContent);
const janela = () => document.querySelector('[role="dialog"]');
const naJanela = () => janela()?.textContent ?? '';
const esperarBusca = async () => {
  await act(async () => new Promise<void>((r) => setTimeout(r, 330)));
  await assentar();
};

beforeEach(() => {
  vi.clearAllMocks();
  for (const f of Object.values(api)) f.mockReset().mockResolvedValue([]);
  api.listPatrimonios.mockResolvedValue([
    { id: 1, nome: 'Mesa', status: 'ativo', setor_id: 1, categoria_id: 1 },
  ]);
  api.listCategorias.mockResolvedValue([
    { id: 1, nome: 'Móveis', descricao: 'Mesas e cadeiras', criado_em: quando(3), atualizado_em: quando(9) },
    { id: 2, nome: 'Informática', descricao: null, criado_em: quando(1) },
  ]);
  api.listSetores.mockResolvedValue([
    { id: 1, nome: 'Oficina' },
    { id: 2, nome: 'Vazio' },
  ]);
  api.listUsuarios.mockResolvedValue([
    { id: 1, username: 'ana', role: { id: 1, name: 'Administrador' }, setor_id: 1, created_at: quando(1) },
    { id: 2, username: 'beto', role: { id: 4, name: 'Usuário' }, setor_id: 1, created_at: quando(2) },
  ]);
  api.listarEmailsUsuarios.mockResolvedValue([{ user_id: 2, email: 'beto@exemplo.com' }]);
});
afterEach(() => desmontar());

describe('abas', () => {
  it('Usuários só para Administrador', async () => {
    await abrir();
    expect(abas()).toEqual(['Categorias', 'Setores', 'Usuários']);
    desmontar();
    await abrir('Gerente');
    expect(abas()).toEqual(['Categorias', 'Setores']);
  });

  it('?aba=usuarios sem ser Administrador cai em Categorias e não pede e-mails', async () => {
    await abrir('Gerente', '?aba=usuarios');
    expect(aba('Categorias').getAttribute('aria-selected')).toBe('true');
    expect(texto()).toContain('Móveis');
    expect(texto()).not.toContain('beto');
    expect(api.listarEmailsUsuarios).not.toHaveBeenCalled();
  });

  it('a aba fica no endereço, e trocar limpa busca e ordem', async () => {
    await abrir('Administrador', '?busca=mov&ordem=-nome');
    expect(ids()).toEqual(['#1']);
    await clicar(aba('Setores'));
    expect(local.search).toBe('?aba=setores');
    expect(ids()).toEqual(['#1', '#2']);
    expect(document.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
  });

  it('busca digitada e ainda não aplicada não vai para a outra aba', async () => {
    await abrir();
    await digitar('Buscar por nome ou descrição', 'mov');
    await clicar(aba('Setores'));
    await esperarBusca();
    expect(ids()).toEqual(['#1', '#2']);
  });
});

describe('lista', () => {
  it('colunas, total, busca sem acento e ordem', async () => {
    await abrir();
    expect(
      [...document.querySelectorAll('th')].map((t) => t.textContent!.replace(/[↑↓↕]/g, '').trim()),
    ).toEqual(['ID', 'Nome', 'Descrição', 'Criado em', 'Ações']);
    expect(texto()).toContain('2 categorias');
    await digitar('Buscar por nome ou descrição', 'informatica');
    await esperarBusca();
    expect(ids()).toEqual(['#2']);
    expect(texto()).toContain('1 categoria');
    await clicar('Limpar');
    await clicar([...document.querySelectorAll('th button')].find((t) => t.textContent!.includes('Criado em'))!);
    expect(ids()).toEqual(['#2', '#1']);
  });

  it('usuários: perfil e setor, com busca por perfil', async () => {
    await abrir('Administrador', '?aba=usuarios');
    expect(texto()).toContain('Oficina');
    await digitar('Buscar por nome ou perfil', 'usuario');
    await esperarBusca();
    expect(ids()).toEqual(['#2']);
  });

  it('vazio e sem resultado dizem coisas diferentes', async () => {
    api.listCategorias.mockResolvedValue([]);
    await abrir();
    expect(texto()).toContain('Nenhuma categoria cadastrada.');
    await digitar('Buscar por nome ou descrição', 'x');
    await esperarBusca();
    expect(texto()).toContain('Nenhuma categoria para mostrar com essa busca.');
  });

  it.each([
    ['Administrador', true],
    ['Gerente', true],
    ['Gestor', false],
    ['Usuário', false],
  ])('%s grava categoria e setor: %s', async (role, pode) => {
    await abrir(role);
    expect(temBotao('Nova categoria')).toBe(pode);
    expect(temBotao('Editar Móveis')).toBe(pode);
    expect(temBotao('Excluir Móveis')).toBe(pode);
    await clicar('Móveis');
    expect(naJanela()).toContain('Mesas e cadeiras');
    expect(naJanela()).toContain('09/01/2026');
  });

  it('Atualizar busca de novo; erro na primeira carga oferece tentar', async () => {
    await abrir();
    await clicar('Atualizar');
    expect(api.listCategorias).toHaveBeenCalledTimes(2);
    desmontar();
    api.listCategorias.mockRejectedValueOnce(new Error('x'));
    await abrir();
    expect(temBotao('Tentar novamente')).toBe(true);
    expect(temBotao('Nova categoria')).toBe(false);
  });
});

describe('criar e editar', () => {
  it.each([
    ['a', 'pelo menos 3 letras'],
    ['     ', 'pelo menos 3 letras'],
    [' MÓVEIS ', 'Já existe uma categoria com esse nome'],
  ])('nome %j não envia', async (nome, aviso) => {
    await abrir();
    await clicar('Nova categoria');
    await digitar('Nome *', nome);
    await clicar('Criar categoria');
    expect(naJanela()).toContain(aviso);
    expect(api.createCategoria).not.toHaveBeenCalled();
  });

  it('duplo clique cria um só, e o novo aparece na lista', async () => {
    api.createCategoria.mockResolvedValue({ id: 3, nome: 'Veículos' });
    await abrir();
    await clicar('Nova categoria');
    await digitar('Nome *', ' Veículos ');
    const criar = botao('Criar categoria');
    await act(async () => {
      criar.click();
      criar.click();
    });
    await assentar();
    expect(api.createCategoria).toHaveBeenCalledTimes(1);
    expect(api.createCategoria).toHaveBeenCalledWith({ nome: 'Veículos', descricao: null });
    expect(janela()).toBeNull();
    expect(ids()).toEqual(['#1', '#2', '#3']);
    expect(toast.success).toHaveBeenCalledWith('Categoria criada.');
  });

  it('recusa aparece na janela, com o que foi digitado', async () => {
    api.createSetor.mockRejectedValue(recusa(400, 'Setor já cadastrado.'));
    await abrir('Gerente', '?aba=setores');
    await clicar('Novo setor');
    await digitar('Nome *', 'Oficina 2');
    await clicar('Criar setor');
    expect(naJanela()).toContain('Setor já cadastrado.');
    expect(campo('Nome *').value).toBe('Oficina 2');
  });

  it('editar aceita o próprio nome e apaga a descrição', async () => {
    api.updateCategoria.mockResolvedValue({ id: 1, nome: 'Móveis', descricao: null });
    await abrir();
    await clicar('Editar Móveis');
    await digitar('Descrição', '');
    await clicar('Salvar');
    expect(api.updateCategoria).toHaveBeenCalledWith(1, { nome: 'Móveis', descricao: null });
    expect(janela()).toBeNull();
  });

  it('nome curto que já existia não impede mudar a descrição', async () => {
    api.listSetores.mockResolvedValue([{ id: 5, nome: 'AB' }]);
    api.updateSetor.mockResolvedValue({ id: 5, nome: 'AB', descricao: 'Nova' });
    await abrir('Administrador', '?aba=setores');
    await clicar('Editar AB');
    await digitar('Descrição', 'Nova');
    await clicar('Salvar');
    expect(api.updateSetor).toHaveBeenCalledWith(5, { nome: 'AB', descricao: 'Nova' });
  });

  it('setor criado aqui vale para as outras telas', async () => {
    api.createSetor.mockResolvedValue({ id: 3, nome: 'Novo setor' });
    await abrir('Administrador', '?aba=setores');
    await clicar('Novo setor');
    await digitar('Nome *', 'Novo setor');
    await clicar('Criar setor');
    expect(dados.setores.map((s) => s.nome)).toContain('Novo setor');
  });
});

describe('excluir', () => {
  it('em uso: diz o que está ligado e não oferece excluir', async () => {
    api.listTransferencias.mockResolvedValue([{ id: 1, patrimonio_id: 1, setor_origem_id: 1, setor_destino_id: 9 }]);
    await abrir('Administrador', '?aba=setores');
    await clicar('Excluir Oficina');
    expect(naJanela()).toContain('1 bem, 2 pessoas e 1 transferência usam este setor.');
    expect(temBotao('Excluir setor')).toBe(false);
    await clicar(botao('Fechar', janela()!));
    expect(janela()).toBeNull();
    expect(api.deleteSetor).not.toHaveBeenCalled();
  });

  it('categoria que só define um inventário também não se exclui', async () => {
    api.listInventarios.mockResolvedValue([{ id: 1, filtro_categoria_id: 2 }]);
    await abrir();
    await clicar('Excluir Informática');
    expect(naJanela()).toContain('1 inventário usa esta categoria.');
    expect(temBotao('Excluir categoria')).toBe(false);
  });

  it('sem uso: confirma, e a recusa fica na janela', async () => {
    await abrir('Administrador', '?aba=setores');
    await clicar('Excluir Vazio');
    api.deleteSetor.mockRejectedValueOnce(recusa(400, 'Não é possível excluir: há bens.'));
    await clicar('Excluir setor');
    expect(naJanela()).toContain('Não é possível excluir: há bens.');
    expect(ids()).toHaveLength(2);
    // Alguém pode ter ligado um bem a ele agora: a lista é buscada de novo.
    expect(api.listPatrimonios.mock.calls.length).toBeGreaterThan(1);
    await clicar('Excluir setor');
    expect(janela()).toBeNull();
    expect(ids()).toEqual(['#1']);
  });
});

describe('usuários', () => {
  const abrirUsuarios = () => abrir('Administrador', '?aba=usuarios');
  const preencher = async () => {
    await clicar('Novo usuário');
    await digitar('Nome de usuário *', 'Caio');
    await digitar('Senha *', 'segredo');
    await digitar('Confirmar senha *', 'segredo');
  };

  it('não há botão de excluir', async () => {
    await abrirUsuarios();
    expect(temBotao('Editar beto')).toBe(true);
    expect(texto()).not.toContain('Excluir');
    expect(temBotao('Excluir beto')).toBe(false);
  });

  it('criar manda tudo de uma vez', async () => {
    api.register.mockResolvedValue({ id: 3, username: 'caio' });
    await abrirUsuarios();
    await preencher();
    await digitar('E-mail corporativo', 'caio@exemplo.com');
    await escolher('Perfil *', 'Gestor');
    await escolher('Setor', 'Oficina');
    await clicar('Criar usuário');
    expect(api.register).toHaveBeenCalledWith({
      username: 'caio',
      password: 'segredo',
      role_name: 'Gestor',
      setor_id: 1,
      email: 'caio@exemplo.com',
    });
    expect(janela()).toBeNull();
    expect(ids()).toContain('#3');
  });

  it.each([
    ['Nome de usuário *', 'BETO', 'Este nome de usuário já está em uso'],
    ['Nome de usuário *', 'ab', 'pelo menos 3 letras'],
    ['Senha *', '12345', 'pelo menos 6 caracteres'],
    ['Confirmar senha *', 'outra1', 'As senhas não são iguais'],
  ])('%s = %s não envia', async (rotulo, valor, aviso) => {
    await abrirUsuarios();
    await preencher();
    await digitar(rotulo, valor);
    await clicar('Criar usuário');
    expect(naJanela()).toContain(aviso);
    expect(api.register).not.toHaveBeenCalled();
  });

  it.each([
    [400, 'Username already registered', 'Nome de usuário *', 'Este nome de usuário já está em uso'],
    [400, 'E-mail já cadastrado em outro usuário', 'E-mail corporativo', 'Este e-mail já está em outro usuário'],
    [422, [{ loc: ['body', 'email'] }], 'E-mail corporativo', 'Confira o e-mail digitado'],
  ])('recusa %s %j marca o campo certo', async (status, detail, rotulo, aviso) => {
    api.register.mockRejectedValue(recusa(status, detail));
    await abrirUsuarios();
    await preencher();
    await clicar('Criar usuário');
    expect(campo(rotulo).getAttribute('aria-invalid')).toBe('true');
    expect(naJanela()).toContain(aviso);
  });

  it('editar traz o e-mail e tira o setor', async () => {
    api.updateUser.mockResolvedValue({ id: 2, username: 'beto', setor_id: null });
    await abrirUsuarios();
    await clicar('Editar beto');
    expect(campo('E-mail corporativo').value).toBe('beto@exemplo.com');
    await escolher('Setor', 'Nenhum');
    await clicar('Salvar');
    // Só o que mudou: outro administrador pode ter mexido no resto.
    expect(api.updateUser).toHaveBeenCalledWith(2, { setor_id: 0 });
  });

  it('mudar tudo manda tudo; apagar o e-mail manda nulo', async () => {
    api.updateUser.mockResolvedValue({ id: 2, username: 'bia' });
    await abrirUsuarios();
    await clicar('Editar beto');
    await digitar('Nome de usuário *', ' Bia ');
    await digitar('E-mail corporativo', '');
    await escolher('Perfil *', 'Gestor');
    await escolher('Setor', 'Vazio');
    await clicar('Salvar');
    expect(api.updateUser).toHaveBeenCalledWith(2, {
      username: 'bia',
      role_name: 'Gestor',
      setor_id: 2,
      email: null,
    });
  });

  it('salvar sem mudar nada só fecha', async () => {
    await abrirUsuarios();
    await clicar('Editar beto');
    await clicar('Salvar');
    expect(janela()).toBeNull();
    expect(api.updateUser).not.toHaveBeenCalled();
  });

  it('o e-mail espera a lista chegar; salvar antes disso não o manda', async () => {
    let chegar!: (v: unknown) => void;
    api.listarEmailsUsuarios.mockReturnValue(new Promise((r) => (chegar = r)));
    api.updateUser.mockRejectedValue(new Error('x'));
    await abrirUsuarios();
    await clicar('Editar beto');
    expect(campo('E-mail corporativo').disabled).toBe(true);
    await escolher('Perfil *', 'Gestor');
    await clicar('Salvar');
    expect(api.updateUser.mock.calls[0][1]).not.toHaveProperty('email');
    await act(async () => chegar([{ user_id: 2, email: 'beto@exemplo.com' }]));
    await assentar();
    expect(campo('E-mail corporativo').disabled).toBe(false);
    expect(campo('E-mail corporativo').value).toBe('beto@exemplo.com');
  });

  it('e-mails que não carregam: avisa e não apaga', async () => {
    api.listarEmailsUsuarios.mockRejectedValue(new Error('x'));
    api.updateUser.mockResolvedValue({ id: 2, username: 'beto' });
    await abrirUsuarios();
    await clicar('Editar beto');
    expect(naJanela()).toContain('Não foi possível carregar o e-mail');
    await escolher('Perfil *', 'Gestor');
    await clicar('Salvar');
    expect(api.updateUser.mock.calls[0][1]).not.toHaveProperty('email');
  });

  it('ver mostra e-mail, perfil e setor', async () => {
    await abrirUsuarios();
    await clicar('beto');
    for (const t of ['beto@exemplo.com', 'Usuário', 'Oficina', '02/01/2026'])
      expect(naJanela()).toContain(t);
  });

  it('redefinir senha manda só a senha, e fechar esquece o que foi digitado', async () => {
    api.updateUser.mockResolvedValue({ id: 2, username: 'beto' });
    await abrirUsuarios();
    await clicar('Redefinir senha de beto');
    await digitar('Nova senha *', 'segredo');
    await clicar('Redefinir senha');
    expect(naJanela()).toContain('As senhas não são iguais');
    await clicar('Cancelar');
    await clicar('Redefinir senha de beto');
    expect(campo('Nova senha *').value).toBe('');
    expect(campo('Nova senha *').autocomplete).toBe('new-password');
    await digitar('Nova senha *', 'segredo');
    await digitar('Confirmar senha *', 'segredo');
    await clicar('Redefinir senha');
    expect(api.updateUser).toHaveBeenCalledWith(2, { password: 'segredo' });
    expect(janela()).toBeNull();
  });

  it('pessoa sem setor abre com Nenhum', async () => {
    api.listUsuarios.mockResolvedValue([{ id: 2, username: 'beto', setor_id: null }]);
    await abrirUsuarios();
    await clicar('Editar beto');
    expect(seletor('Setor').textContent).toContain('Nenhum');
  });
});
