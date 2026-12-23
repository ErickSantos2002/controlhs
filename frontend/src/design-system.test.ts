import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
// @ts-expect-error a configuração do Tailwind é JS sem tipos
import config from '../tailwind.config.js';

/** Os tokens do design system chegam às classes, e só eles mandam nas cores. */

const RAIZ = __dirname;
const ler = (caminho: string) => readFileSync(join(RAIZ, caminho), 'utf-8');
const semComentarios = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

function arquivosDeEstilo(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivosDeEstilo(caminho);
    return nome.endsWith('.css') ? [caminho] : [];
  });
}

async function gerar(classes: string) {
  const r = await postcss([
    tailwindcss({ ...config, safelist: [], content: [{ raw: classes }] }),
  ]).process('@tailwind utilities', { from: undefined });
  return r.css;
}

describe('tokens no Tailwind', () => {
  it('cor de token aceita opacidade', async () => {
    // `var(--x)` puro na configuração faz `bg-action/10` sumir sem erro.
    expect(await gerar('bg-action/10')).toContain(
      'color-mix(in srgb, var(--action) calc(0.1 * 100%), transparent)',
    );
  });

  it.each(['bg-darkGray', 'bg-mediumGray', 'text-lightGray', 'border-accentGray'])(
    '%s segue valendo para as telas não migradas',
    async (classe) => {
      expect(await gerar(classe)).toContain(`.${classe}`);
    },
  );
});

describe('CSS do sistema', () => {
  it('importa o design system antes do Tailwind', () => {
    const css = semComentarios(ler('styles/index.css'));
    expect(css.trimStart().startsWith('@import "../design-system/styles.css";')).toBe(true);
  });

  it('não redefine token do design system', () => {
    const tokens = new Set(
      readdirSync(join(RAIZ, 'design-system/tokens')).flatMap((nome) =>
        [...semComentarios(ler(`design-system/tokens/${nome}`)).matchAll(/(--[\w-]+)\s*:/g)].map(
          (m) => m[1],
        ),
      ),
    );
    expect(tokens.size).toBeGreaterThan(50);

    const proprios = [...semComentarios(ler('styles/index.css')).matchAll(/(--[\w-]+)\s*:/g)];
    expect(proprios.map((m) => m[1]).filter((t) => tokens.has(t))).toEqual([]);
  });

  it('nenhum url() aponta para servidor externo', () => {
    const estilos = arquivosDeEstilo(RAIZ);
    expect(estilos.length).toBeGreaterThan(5);
    for (const arquivo of estilos) {
      const css = semComentarios(readFileSync(arquivo, 'utf-8'));
      expect(css.match(/url\(\s*['"]?\s*(https?:)?\/\//gi), arquivo).toBeNull();
    }
  });
});
