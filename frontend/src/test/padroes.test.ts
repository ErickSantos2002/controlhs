import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Trava dos padrões visuais (seção 7 do desenho do redesign).
 *
 * Vale para todo o código em `src/`, inclusive arquivo novo: nada de cor fixa,
 * `alert` ou recurso de fora. Ficam de fora o kit em `components/ui` e o
 * `design-system`, que são cópia do HelpHS, e o que está em `FORA`.
 */
const FORA = new Map([
  ['components/LogoMicrosoft.tsx', 'as cores são da marca Microsoft'],
  ['lib/etiqueta.ts', 'a etiqueta é impressa em papel branco, sem tema'],
]);

const RAIZ = join(__dirname, '..');
const ARQUIVOS = readdirSync(RAIZ, { recursive: true, encoding: 'utf-8' })
  .map((caminho) => caminho.replace(/\\/g, '/'))
  .filter(
    (caminho) =>
      /\.tsx?$/.test(caminho) &&
      !/\.test\.tsx?$/.test(caminho) &&
      !/^(components\/ui|design-system|test)\//.test(caminho) &&
      !FORA.has(caminho),
  );

const PROIBIDOS: [nome: string, padrao: RegExp, exemplo: string][] = [
  ['hexadecimal', /#[0-9a-fA-F]{6}\b|\[#[0-9a-fA-F]{3,8}\]/, 'bg-[#1e1e1e]'],
  ['dark:', /\bdark:/, 'dark:text-white'],
  [
    'cor crua',
    /\b(?:bg|text|border|ring|from|to|via|fill|stroke|divide|placeholder)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|pink|rose)-\d/,
    'text-gray-500',
  ],
  [
    'branco ou preto fixo',
    /\b(?:bg|text|border|ring|from|to|via|fill|stroke|divide|placeholder)-(?:white|black)\b/,
    'bg-white',
  ],
  ['cor antiga', /(?:darkGray|mediumGray|lightGray|accentGray)\b/, 'bg-darkGray'],
  ['texto menor que 12px', /text-\[(?:\d|1[01])px\]/, 'text-[11px]'],
  ['animação em laço', /animate-(?:ping|pulse|bounce|blink)/, 'animate-ping'],
  [
    'caixa do navegador',
    /(?:^|[^.\w])(?:alert|confirm|prompt)\(|window\.(?:alert|confirm|prompt)\(/m,
    "alert('oi')",
  ],
  [
    'recurso externo',
    /src\s*=\s*[{"'`][^>]{0,200}https?:\/\/|icons8/,
    '<img src="https://exemplo.com/a.png">',
  ],
];

const semComentarios = (codigo: string) =>
  codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const violacoes = (codigo: string) =>
  PROIBIDOS.filter(([, padrao]) => padrao.test(semComentarios(codigo))).map(([nome]) => nome);

describe('padrões visuais', () => {
  it.each(PROIBIDOS)('a trava pega: %s', (nome, _padrao, exemplo) => {
    expect(violacoes(exemplo)).toContain(nome);
  });

  it('varre o código inteiro, e as exceções existem', () => {
    expect(ARQUIVOS).toEqual(
      expect.arrayContaining(['main.tsx', 'pages/Logs.tsx', 'components/layout/Sidebar.tsx']),
    );
    for (const arquivo of FORA.keys()) expect(existsSync(join(RAIZ, arquivo))).toBe(true);
  });

  it.each(ARQUIVOS)('%s segue os padrões', (arquivo) => {
    expect(violacoes(readFileSync(join(RAIZ, arquivo), 'utf-8'))).toEqual([]);
  });
});
