import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import toast from 'react-hot-toast';
import { montar } from '../test/montar';
import { botao, campo, clicar, digitar, escolher, seletor, temBotao, texto } from '../test/tela';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
let role = 'Administrador';
let patrimonios: object[] = [];
const createTransferencia = vi.fn();
const verificarTransferenciaPendente = vi.fn();
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 1, role } }) }));
vi.mock('../context/TransferenciasContext', () => ({
  useTransferencias: () => ({ createTransferencia, verificarTransferenciaPendente }),
}));
const setores = [
  { id: 1, nome: 'Oficina' },
  { id: 2, nome: 'Escritório' },
];
const usuarios = [
  { id: 1, username: 'ana' },
  { id: 2, username: 'beto' },
  { id: 3, username: 'caio' },
];
vi.mock('../context/PatrimoniosContext', () => ({
  usePatrimonios: () => ({ patrimonios, setores, categorias: [], usuarios }),
}));

import TransferenciaModal from './TransferenciaModal';

const aoFechar = vi.fn();
let desmontar = () => {};
const abrir = async (aberto = true) => {
  desmontar = (await montar(<TransferenciaModal aberto={aberto} aoFechar={aoFechar} />)).desmontar;
};
const opcoes = async (rotulo: string) => {
  await clicar(seletor(rotulo));
  const lidas = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim());
  await clicar(seletor(rotulo));
  return lidas;
};
const MOTIVO = 'Mudança de sala';
const irAoPasso2 = async (bem = 'Mesa (SN-1)') => {
  await abrir();
  await escolher('Patrimônio *', bem);
  await clicar('Avançar');
};

beforeEach(() => {
  vi.resetAllMocks();
  role = 'Administrador';
  verificarTransferenciaPendente.mockReturnValue(false);
  patrimonios = [
    { id: 1, nome: 'Mesa', numero_serie: 'SN-1', setor_id: 1, responsavel_id: 1, status: 'ativo' },
    { id: 2, nome: 'Cadeira', setor_id: 2, responsavel_id: 2, status: 'manutencao' },
    { id: 3, nome: 'Furadeira', setor_id: 1, responsavel_id: 1, status: 'baixado' },
  ];
});
afterEach(() => desmontar());

describe('nova transferência', () => {
  it('fechada, não aparece', async () => {
    await abrir(false);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it.each(['Usuário', 'Gerente'])('%s só vê os próprios bens', async (perfil) => {
    role = perfil;
    await abrir();
    expect(await opcoes('Patrimônio *')).toEqual(['Selecione…', 'Mesa (SN-1)']);
  });

  it.each(['Administrador', 'Gestor'])('%s vê todos, menos os baixados', async (perfil) => {
    role = perfil;
    await abrir();
    expect(await opcoes('Patrimônio *')).toEqual(['Selecione…', 'Cadeira', 'Mesa (SN-1)']);
  });

  it('sem bem para transferir, diz', async () => {
    role = 'Usuário';
    patrimonios = [];
    await abrir();
    expect(texto()).toContain('Você não tem patrimônio ativo no seu nome para transferir.');
    expect(temBotao('Avançar')).toBe(false);
  });

  it('sem bem, ou com transferência pendente, não passa do primeiro passo', async () => {
    await abrir();
    await clicar('Avançar');
    expect(texto()).toContain('Selecione um patrimônio');
    verificarTransferenciaPendente.mockReturnValue(true);
    await escolher('Patrimônio *', 'Cadeira');
    await clicar('Avançar');
    expect(texto()).toContain('Este patrimônio já possui uma transferência pendente');
    expect(texto()).toContain('Passo 1 de 3');
  });

  it('o passo 2 mostra de onde sai e não oferece o atual como destino', async () => {
    await irAoPasso2();
    expect(texto()).toContain('Passo 2 de 3');
    expect(texto()).toContain('Oficina');
    expect(texto()).toContain('ana');
    expect(await opcoes('Novo setor')).toEqual(['Manter setor atual', 'Escritório']);
    expect(await opcoes('Novo responsável')).toEqual(['Manter responsável atual', 'beto', 'caio']);
  });

  it('sem destino, ou com motivo curto, não avança e diz por quê', async () => {
    await irAoPasso2();
    await digitar('Motivo *', ' abcdefghi ');
    await clicar('Avançar');
    expect(texto()).toContain('Escolha um novo setor ou um novo responsável');
    expect(texto()).toContain('O motivo deve ter pelo menos 10 caracteres');
    expect(texto()).toContain('Passo 2 de 3');
  });

  it('só o responsável muda: o setor vai vazio', async () => {
    await irAoPasso2();
    await escolher('Novo responsável', 'beto');
    await digitar('Motivo *', ` ${MOTIVO} `);
    await clicar('Avançar');
    expect(texto()).toContain('Passo 3 de 3');
    expect(texto()).toContain('Oficina (não muda)');
    expect(texto()).toContain('ana → beto');
    await clicar('Solicitar transferência');
    expect(createTransferencia).toHaveBeenCalledWith({
      patrimonio_id: 1,
      setor_origem_id: 1,
      setor_destino_id: undefined,
      responsavel_origem_id: 1,
      responsavel_destino_id: 2,
      motivo: MOTIVO,
    });
    expect(toast.success).toHaveBeenCalledOnce();
    expect(aoFechar).toHaveBeenCalledOnce();
  });

  it('Voltar guarda o que foi preenchido; trocar o bem limpa o destino', async () => {
    await irAoPasso2();
    await escolher('Novo setor', 'Escritório');
    await digitar('Motivo *', MOTIVO);
    await clicar('Avançar');
    await clicar('Voltar');
    expect(seletor('Novo setor').textContent).toContain('Escritório');
    expect(campo('Motivo *').value).toBe(MOTIVO);
    await clicar('Voltar');
    await escolher('Patrimônio *', 'Cadeira');
    await clicar('Avançar');
    expect(seletor('Novo setor').textContent).toContain('Manter setor atual');
    expect(campo('Motivo *').value).toBe(MOTIVO);
  });

  const irAoPasso3 = async () => {
    await irAoPasso2();
    await escolher('Novo setor', 'Escritório');
    await digitar('Motivo *', MOTIVO);
    await clicar('Avançar');
  };

  it('o segundo clique de um clique duplo em Avançar não pula a confirmação', async () => {
    await irAoPasso3();
    botao('Solicitar transferência').dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }),
    );
    expect(createTransferencia).not.toHaveBeenCalled();
  });

  it('dois cliques gravam uma vez', async () => {
    await irAoPasso3();
    const b = botao('Solicitar transferência');
    b.click();
    b.click();
    await clicar(document.body);
    expect(createTransferencia).toHaveBeenCalledOnce();
  });

  it('a recusa da API aparece na janela e nada se perde', async () => {
    createTransferencia.mockRejectedValue({ response: { data: { detail: 'Já existe outra.' } } });
    await irAoPasso3();
    await clicar('Solicitar transferência');
    expect(texto()).toContain('Já existe outra.');
    expect(texto()).toContain('Oficina → Escritório');
    expect(aoFechar).not.toHaveBeenCalled();
  });
});
