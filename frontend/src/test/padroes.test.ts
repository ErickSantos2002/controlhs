import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Trava dos padrões visuais (seção 7 do desenho do redesign).
 *
 * Tela migrada entra em `MIGRADOS` e não volta a ter cor fixa, `alert` ou
 * recurso de fora. Na última etapa a lista vira `src/` inteiro.
 *
 * Fora da lista de propósito: o kit em `components/ui`, que é cópia do HelpHS.
 */
const MIGRADOS: string[] = [
  'App.tsx',
  'router.tsx',
  'components/AnexosList.tsx',
  'components/AnexosSection.tsx',
  'components/AnexoUpload.tsx',
  'components/BaixaDetalhes.tsx',
  'components/BaixaModal.tsx',
  'components/BarraDeFiltros.tsx',
  'components/Carregando.tsx',
  'components/CentralButton.tsx',
  'components/ErrorBoundary.tsx',
  'components/ProtectedRoute.tsx',
  'components/ConfirmDialog.tsx',
  'components/DecisaoModal.tsx',
  'components/Ficha.tsx',
  'components/InventarioDetalhes.tsx',
  'components/InventarioModal.tsx',
  'components/PatrimonioModal.tsx',
  'components/PecasDaLista.tsx',
  'components/SeletorDaLista.tsx',
  'components/SeloDeStatus.tsx',
  'components/TransferenciaDetalhes.tsx',
  'components/TransferenciaModal.tsx',
  'components/cadastros/CadastroModal.tsx',
  'components/cadastros/CamposDeSenha.tsx',
  'components/cadastros/DetalhesDoCadastro.tsx',
  'components/cadastros/ExcluirCadastro.tsx',
  'components/cadastros/SenhaModal.tsx',
  'components/cadastros/UsuarioModal.tsx',
  'components/inventarios/ItemDaConferencia.tsx',
  'components/painel/Barras.tsx',
  'components/painel/Pendencias.tsx',
  'components/patrimonios/ExcluirPatrimonio.tsx',
  'components/patrimonios/FiltrosDosBens.tsx',
  'components/patrimonios/HistoricoDoBem.tsx',
  'components/layout/AppLayout.tsx',
  'components/layout/Sidebar.tsx',
  'components/layout/Topbar.tsx',
  'components/ui/Avisos.tsx',
  'components/layout/MolduraDeEntrada.tsx',
  'pages/AuthCallback.tsx',
  'pages/Baixas.tsx',
  'pages/Bloqueio.tsx',
  'pages/CadastrosBasicos.tsx',
  'pages/Dashboard.tsx',
  'pages/InventarioConferencia.tsx',
  'pages/Inventarios.tsx',
  'pages/Login.tsx',
  'pages/Logs.tsx',
  'pages/NotFound.tsx',
  'pages/PatrimonioPagina.tsx',
  'pages/Patrimonios.tsx',
  'pages/Transferencias.tsx',
];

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

  it.each(MIGRADOS)('%s segue os padrões', (arquivo) => {
    const caminho = join(__dirname, '..', arquivo);
    expect(existsSync(caminho), `${arquivo} não existe`).toBe(true);
    expect(violacoes(readFileSync(caminho, 'utf-8'))).toEqual([]);
  });
});
