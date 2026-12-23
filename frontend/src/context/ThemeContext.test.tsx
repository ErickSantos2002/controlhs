import { describe, it, expect, beforeEach } from 'vitest';
import { montar } from '../test/montar';
import { ThemeProvider } from './ThemeContext';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove('dark');
});

describe('tema', () => {
  it.each([
    ['dark', true],
    ['light', false],
    [null, false],
  ])('com "%s" salvo, escuro = %s', async (salvo, escuro) => {
    if (salvo) localStorage.setItem('theme', salvo);

    const { caixa, desmontar } = await montar(
      <ThemeProvider>
        <p>ok</p>
      </ThemeProvider>,
    );

    expect(document.documentElement.classList.contains('dark')).toBe(escuro);
    // A cor do documento vem dos tokens; o provider não desenha nada.
    expect(caixa.innerHTML).toBe('<p>ok</p>');
    desmontar();
  });
});
