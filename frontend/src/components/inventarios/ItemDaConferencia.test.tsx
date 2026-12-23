import { act, useState } from 'react';
import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import type { ItemInventario } from '../../types/inventarios.types';
import { montar } from '../../test/montar';
import { ItemDaConferencia } from './ItemDaConferencia';

let desmontar = () => {};
afterEach(() => desmontar());

const aoMarcar = vi.fn();
const aoRascunhar = vi.fn();
const aoSalvarObservacao = vi.fn();
beforeEach(() => vi.clearAllMocks());

const mesa: ItemInventario = {
  id: 1012,
  inventario_id: 1,
  patrimonio_id: 12,
  situacao: 'divergencia',
  observacoes: 'Em outra sala',
  data_conferencia: '2026-12-10T15:00:00Z',
  criado_em: '',
  atualizado_em: '',
  patrimonio: { id: 12, nome: 'Mesa', numero_serie: 'X12' },
};
const fixos = { aoMarcar, aoRascunhar, aoSalvarObservacao };

async function abrir(item = mesa, props = {}) {
  const r = await montar(
    <ul>
      <ItemDaConferencia item={item} podeEditar gravando={false} rascunho={undefined} {...fixos} {...props} />
    </ul>,
  );
  desmontar = r.desmontar;
  return r.caixa;
}
const botao = (caixa: Element, nome: string) =>
  [...caixa.querySelectorAll('button')].find((b) => b.textContent?.trim() === nome)!;
const situacoes = (caixa: Element) => [
  ...caixa.querySelectorAll<HTMLButtonElement>('[role="group"] button'),
];

it('mostra os dados do bem', async () => {
  const texto = (await abrir()).textContent!;
  for (const t of ['#0012', 'Mesa', 'SN X12', '10/12/2026', 'Em outra sala']) expect(texto).toContain(t);
});

it('sem série, não escreve SN', async () => {
  const caixa = await abrir({ ...mesa, patrimonio: { id: 12, nome: 'Mesa', numero_serie: null } });
  expect(caixa.textContent).not.toContain('SN');
});

it('quatro botões altos, com a situação atual pressionada', async () => {
  const caixa = await abrir();
  const botoes = situacoes(caixa);
  expect(botoes.map((b) => b.textContent)).toEqual([
    'Encontrado',
    'Não encontrado',
    'Divergência',
    'Conferido',
  ]);
  expect(botoes.every((b) => b.classList.contains('min-h-11'))).toBe(true);
  expect(botoes.filter((b) => b.getAttribute('aria-pressed') === 'true')).toEqual([botoes[2]]);
  await act(async () => botoes[0].click());
  expect(aoMarcar).toHaveBeenCalledWith(mesa, 'encontrado');
});

it('só consulta: nenhum botão, e a observação continua à vista', async () => {
  const caixa = await abrir(mesa, { podeEditar: false });
  expect(caixa.querySelector('button')).toBeNull();
  expect(caixa.textContent).toContain('Em outra sala');
});

it('gravando, trava os botões', async () => {
  const caixa = await abrir(mesa, { gravando: true, rascunho: 'x' });
  expect(situacoes(caixa).every((b) => b.disabled)).toBe(true);
  expect(botao(caixa, 'Salvar').disabled).toBe(true);
});

it('abre a observação com o texto que já existe', async () => {
  const caixa = await abrir();
  await act(async () => botao(caixa, 'Editar observação').click());
  expect(aoRascunhar).toHaveBeenCalledWith(1012, 'Em outra sala');
  desmontar();
  const nova = await abrir({ ...mesa, observacoes: null });
  await act(async () => botao(nova, 'Observação').click());
  expect(aoRascunhar).toHaveBeenLastCalledWith(1012, '');
});

it('salva ou descarta o rascunho', async () => {
  const caixa = await abrir(mesa, { rascunho: 'novo texto' });
  expect(caixa.querySelector('textarea')!.value).toBe('novo texto');
  await act(async () => botao(caixa, 'Salvar').click());
  expect(aoSalvarObservacao).toHaveBeenCalledWith(mesa, 'novo texto');
  await act(async () => botao(caixa, 'Cancelar').click());
  expect(aoRascunhar).toHaveBeenCalledWith(1012, undefined);
});

it('não se redesenha quando nada dele mudou', async () => {
  let leituras = 0;
  const vigiado: ItemInventario = {
    ...mesa,
    patrimonio: {
      id: 12,
      get nome() {
        leituras++;
        return 'Mesa';
      },
    },
  };
  let mexer!: () => void;
  function Pai() {
    const [, setN] = useState(0);
    mexer = () => setN((n) => n + 1);
    return (
      <ItemDaConferencia item={vigiado} podeEditar gravando={false} rascunho={undefined} {...fixos} />
    );
  }
  desmontar = (await montar(<Pai />)).desmontar;
  const antes = leituras;
  expect(antes).toBeGreaterThan(0);
  await act(async () => mexer());
  expect(leituras).toBe(antes);
});
