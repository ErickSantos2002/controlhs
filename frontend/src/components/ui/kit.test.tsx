import { act, useState } from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { montar } from '../../test/montar';
import { Button, Input, Modal, Pagination } from '.';

/** O comportamento do kit com que as telas contam. */

let desmontar = () => {};
afterEach(() => {
  desmontar();
  desmontar = () => {};
});

async function desenhar(el: React.ReactElement) {
  const r = await montar(el);
  desmontar = r.desmontar;
  return r.caixa;
}

const clicar = (el: Element) =>
  act(async () => {
    (el as HTMLElement).click();
  });

describe('Modal', () => {
  function Exemplo({ aoFechar }: { aoFechar: () => void }) {
    const [aberta, setAberta] = useState(false);
    return (
      <>
        <button id="abrir" onClick={() => setAberta(true)}>
          Abrir
        </button>
        <Modal
          open={aberta}
          title="Exemplo"
          onClose={() => {
            aoFechar();
            setAberta(false);
          }}
        >
          <input />
        </Modal>
      </>
    );
  }

  async function abrir() {
    const aoFechar = vi.fn();
    const caixa = await desenhar(<Exemplo aoFechar={aoFechar} />);
    const botao = caixa.querySelector<HTMLButtonElement>('#abrir')!;
    botao.focus();
    await clicar(botao);
    const janela = document.querySelector('[role="dialog"]')!;
    return { aoFechar, botao, janela };
  }

  it('fecha no Escape e devolve o foco', async () => {
    const { aoFechar, botao, janela } = await abrir();
    expect(janela.contains(document.activeElement)).toBe(true);

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    expect(aoFechar).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(botao);
  });

  it('fecha no X, não no fundo', async () => {
    const { aoFechar, janela } = await abrir();

    await clicar(janela.firstElementChild!);
    expect(aoFechar).not.toHaveBeenCalled();

    await clicar(janela.querySelector('button')!);
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });
});

it('Button em loading não dispara clique', async () => {
  const aoClicar = vi.fn();
  const caixa = await desenhar(
    <Button loading onClick={aoClicar}>
      Salvar
    </Button>,
  );
  const botao = caixa.querySelector('button')!;
  await clicar(botao);
  expect(botao.disabled).toBe(true);
  expect(aoClicar).not.toHaveBeenCalled();
});

it('Input liga rótulo e erro ao campo', async () => {
  const caixa = await desenhar(<Input label="Nome" error="Informe o nome." />);
  const campo = caixa.querySelector('input')!;
  expect(campo.labels?.[0]?.textContent).toContain('Nome');
  expect(campo.getAttribute('aria-invalid')).toBe('true');
  const descricao = campo.getAttribute('aria-describedby')!.split(' ')[0];
  expect(document.getElementById(descricao)?.textContent).toContain('Informe o nome.');
});

it('Pagination diz a faixa em frase', async () => {
  const caixa = await desenhar(
    <Pagination page={2} pageSize={10} total={84} onPageChange={() => {}} itemLabel="patrimônios" />,
  );
  expect(caixa.textContent).toContain('Mostrando 11 a 20 de 84 patrimônios');
});
