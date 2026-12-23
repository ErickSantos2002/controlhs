import { STATUS } from '../components/SeloDeStatus';
import type { InventarioComItens } from '../types/inventarios.types';
import { contarItens, mostrarIdDoBem } from './conferencia';
import { dataEHora } from './datas';
import { escopoDe } from './inventarios';

type Nome = (id?: number | null) => string;
interface NomesDoRelatorio {
  setor: Nome;
  categoria: Nome;
  pessoa: Nome;
}

/** O que vai escrito no relatório de um inventário. */
export function dadosDoRelatorio(inv: InventarioComItens, nomes: NomesDoRelatorio) {
  const n = contarItens(inv.itens);
  const informacoes: [string, string][] = [
    ['Título', inv.titulo],
    ['Descrição', inv.descricao ?? ''],
    ['Tipo', escopoDe(inv, nomes)],
    ['Status', STATUS.inventario[inv.status].rotulo],
    ['Responsável', nomes.pessoa(inv.responsavel_id)],
    ['Início', dataEHora(inv.data_inicio)],
    ['Fim', inv.data_fim ? dataEHora(inv.data_fim) : ''],
  ];
  const numeros: [string, string][] = [
    ['Total de itens', String(n.total_itens)],
    ['Encontrados', String(n.encontrados)],
    ['Não encontrados', String(n.nao_encontrados)],
    ['Divergências', String(n.divergencias)],
    ['Conferidos', String(n.conferidos)],
    ['Pendentes', String(n.pendentes)],
  ];
  const titulo = inv.titulo
    .replace(/[^\p{L}\p{N}-]+/gu, '_')
    .slice(0, 60)
    .replace(/^_|_$/g, '');
  return {
    informacoes: informacoes.filter(([, valor]) => valor),
    numeros,
    itens: [...inv.itens]
      .sort((a, b) => a.patrimonio_id - b.patrimonio_id)
      .map((i) => [
        mostrarIdDoBem(i.patrimonio_id),
        i.patrimonio?.nome || '—',
        i.patrimonio?.numero_serie || '—',
        STATUS.itemInventario[i.situacao]?.rotulo ?? i.situacao,
        i.observacoes || '—',
      ]),
    arquivo: `inventario_${inv.id}_${titulo}.pdf`,
  };
}

const MARGEM = 14;
/** Cor de papel, não de tela. */
const CABECALHO: [number, number, number] = [66, 139, 202];

/** O PDF pronto. A biblioteca é grande e só carrega quando alguém pede. */
export async function montarRelatorio(inv: InventarioComItens, nomes: NomesDoRelatorio) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const { informacoes, numeros, itens } = dadosDoRelatorio(inv, nomes);
  const doc = new jsPDF();
  const largura = doc.internal.pageSize.getWidth();
  const pe = doc.internal.pageSize.getHeight() - 10;
  const fimDaTabela = () =>
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const secao = (titulo: string, y: number) => {
    doc.setFontSize(12).setFont('helvetica', 'bold');
    doc.text(titulo, MARGEM, y);
    return y + 4;
  };
  const margin = { left: MARGEM, right: MARGEM, bottom: 18 };

  doc.setFontSize(18).setFont('helvetica', 'bold');
  doc.text('RELATÓRIO DE INVENTÁRIO', largura / 2, 20, { align: 'center' });

  // Em tabela, texto longo quebra a linha em vez de sair da folha.
  autoTable(doc, {
    startY: 30,
    body: informacoes,
    theme: 'plain',
    styles: { cellPadding: 1 },
    columnStyles: { 0: { cellWidth: 32, fontStyle: 'bold' } },
    margin,
  });
  autoTable(doc, {
    startY: secao('Números', fimDaTabela() + 10),
    head: [['Indicador', 'Quantidade']],
    body: numeros,
    theme: 'grid',
    headStyles: { fillColor: CABECALHO },
    margin,
  });
  const inicioDosItens = secao('Itens do inventário', fimDaTabela() + 10);
  if (itens.length === 0) {
    doc.setFontSize(10).setFont('helvetica', 'normal');
    doc.text('Este inventário não tem itens.', MARGEM, inicioDosItens + 4);
  } else {
    autoTable(doc, {
      startY: inicioDosItens,
      head: [['ID', 'Patrimônio', 'Nº de série', 'Situação', 'Observações']],
      body: itens,
      theme: 'grid',
      headStyles: { fillColor: CABECALHO },
      styles: { fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 16 },
        1: { cellWidth: 52 },
        2: { cellWidth: 36 },
        3: { cellWidth: 28 },
      },
      margin,
    });
  }

  const paginas = doc.getNumberOfPages();
  const gerado = `Gerado em: ${new Date().toLocaleString('pt-BR')}`;
  doc.setFontSize(8).setFont('helvetica', 'normal');
  for (let pagina = 1; pagina <= paginas; pagina++) {
    doc.setPage(pagina);
    doc.text(gerado, MARGEM, pe);
    doc.text(`Página ${pagina} de ${paginas}`, largura / 2, pe, { align: 'center' });
  }
  return doc;
}

export async function baixarRelatorio(inv: InventarioComItens, nomes: NomesDoRelatorio) {
  const doc = await montarRelatorio(inv, nomes);
  doc.save(dadosDoRelatorio(inv, nomes).arquivo);
}
