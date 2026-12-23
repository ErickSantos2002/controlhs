import { act, useState } from 'react';
import { afterEach, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { montar } from './test/montar';
import Bloqueio from './pages/Bloqueio';

vi.mock('./router', () => ({
  default: function Rotas() {
    const [negado, setNegado] = useState(true);
    return (
      <>
        <button onClick={() => setNegado(false)}>sair daqui</button>
        {negado && <Bloqueio />}
      </>
    );
  },
}));

import App from './App';

let desmontar = () => {};
afterEach(() => desmontar());

it('o título da aba volta ao normal depois do Acesso negado', async () => {
  const r = await montar(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  desmontar = r.desmontar;
  await vi.waitFor(() => expect(document.title).toBe('Acesso negado | ControlHS'));

  await act(async () => r.caixa.querySelector('button')!.click());

  await vi.waitFor(() => expect(document.title).toBe('ControlHS'));
});
