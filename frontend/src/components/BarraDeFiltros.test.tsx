import { act, useState } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { montar } from '../test/montar';
import { botao, campo, clicar, digitar, temBotao, texto } from '../test/tela';
import { BarraDeFiltros } from './BarraDeFiltros';

const aoBuscar = vi.fn();
const aoLimpar = vi.fn();
let mudar: (props: Partial<React.ComponentProps<typeof BarraDeFiltros>>) => void;
let desmontar = () => {};
const avancar = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

async function abrir(inicial: Partial<React.ComponentProps<typeof BarraDeFiltros>> = {}) {
  function Raiz() {
    const [props, setProps] = useState(inicial);
    mudar = (p) => act(() => setProps((atual) => ({ ...atual, ...p })));
    return (
      <BarraDeFiltros
        titulo="Coisas"
        descricao="Todas elas"
        busca=""
        aoBuscar={aoBuscar}
        rotuloDaBusca="Buscar coisa"
        filtros={<p>filtro a</p>}
        ativosEmMais={0}
        podeLimpar={false}
        aoLimpar={aoLimpar}
        acoes={<button>Nova</button>}
        {...props}
      />
    );
  }
  desmontar = (await montar(<Raiz />)).desmontar;
  vi.useFakeTimers();
}
beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  vi.useRealTimers();
  desmontar();
});

describe('barra de filtros', () => {
  it('a busca avisa 300 ms depois da última tecla, uma vez', async () => {
    await abrir();
    await digitar('Buscar coisa', 'me');
    await avancar(200);
    await digitar('Buscar coisa', 'mesa');
    await avancar(299);
    expect(aoBuscar).not.toHaveBeenCalled();
    await avancar(1);
    expect(aoBuscar.mock.calls).toEqual([['mesa']]);
  });

  it('avisa a função de agora, não a de quando se digitou', async () => {
    const nova = vi.fn();
    await abrir();
    await digitar('Buscar coisa', 'mesa');
    mudar({ aoBuscar: nova });
    await avancar(300);
    expect(nova).toHaveBeenCalledWith('mesa');
    expect(aoBuscar).not.toHaveBeenCalled();
  });

  it('Enter busca na hora', async () => {
    await abrir();
    await digitar('Buscar coisa', '0001');
    await act(async () =>
      void campo('Buscar coisa').form!.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      ),
    );
    expect(aoBuscar.mock.calls).toEqual([['0001']]);
    await avancar(500);
    expect(aoBuscar).toHaveBeenCalledTimes(1);
  });

  it('mudar por fora troca o campo; a própria busca não atrapalha a digitação', async () => {
    await abrir({ busca: 'mesa' });
    expect(campo('Buscar coisa').value).toBe('mesa');
    mudar({ busca: '' });
    expect(campo('Buscar coisa').value).toBe('');
    await digitar('Buscar coisa', 'cad');
    await avancar(300);
    await digitar('Buscar coisa', 'cadeira');
    mudar({ busca: 'cad' });
    expect(campo('Buscar coisa').value).toBe('cadeira');
  });

  it('Limpar só com filtro, e descarta a busca que ainda ia sair', async () => {
    await abrir();
    expect(temBotao('Limpar')).toBe(false);
    mudar({ podeLimpar: true });
    await digitar('Buscar coisa', 'mesa');
    await act(async () => botao('Limpar').click());
    expect(aoLimpar).toHaveBeenCalledTimes(1);
    expect(campo('Buscar coisa').value).toBe('');
    await avancar(500);
    expect(aoBuscar).not.toHaveBeenCalled();
  });

  it('Mais filtros diz quantos estão ativos e abre', async () => {
    await abrir({ maisFiltros: <p>filtro b</p>, ativosEmMais: 2 });
    vi.useRealTimers();
    expect(texto()).not.toContain('filtro b');
    const mais = botao('Mais filtros (2)');
    expect(mais.getAttribute('aria-expanded')).toBe('false');
    await clicar(mais);
    expect(mais.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(mais.getAttribute('aria-controls')!)!.textContent).toBe('filtro b');
  });

  it('sem filtros extras, não oferece Mais filtros', async () => {
    await abrir();
    expect(texto()).not.toContain('Mais filtros');
  });
});
