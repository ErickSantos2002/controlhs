import JsBarcode from 'jsbarcode';
import logoHS from '../assets/HS2.ico';
import type { Patrimonio } from '../types/patrimonios.types';
import { codigoDoBem } from './conferencia';

/** O que vai escrito na etiqueta. As já coladas nos bens têm quatro dígitos. */
export function dadosDaEtiqueta(bem: Pick<Patrimonio, 'id' | 'nome'>) {
  const codigo = codigoDoBem(bem.id);
  return {
    codigo,
    texto: `ID: ${codigo}`,
    arquivo: `adesivo_patrimonio_${codigo}_${bem.nome.replace(/[^a-zA-Z0-9]/g, '_')}.png`,
  };
}

function carregarImagem(src: string): Promise<HTMLImageElement> {
  return new Promise((resolver, recusar) => {
    const imagem = new Image();
    imagem.onload = () => resolver(imagem);
    imagem.onerror = () => recusar(new Error('Não foi possível carregar o logo da etiqueta.'));
    imagem.src = src;
  });
}

/**
 * Gera e baixa a etiqueta do bem (500x150). As cores são fixas de propósito:
 * é papel, não tela.
 */
export async function baixarEtiqueta(bem: Patrimonio): Promise<void> {
  const { codigo, texto, arquivo } = dadosDaEtiqueta(bem);
  const falha = () => new Error('Não foi possível gerar a etiqueta. Tente novamente.');

  const barras = document.createElement('canvas');
  try {
    JsBarcode(barras, codigo, {
      format: 'CODE128',
      width: 2,
      height: 80,
      displayValue: false,
      margin: 0,
    });
  } catch {
    throw falha();
  }
  const logo = await carregarImagem(logoHS);

  const largura = 500;
  const altura = 150;
  const canvas = document.createElement('canvas');
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw falha();

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, largura, altura);

  const ladoDoLogo = 100;
  ctx.drawImage(logo, 15, (altura - ladoDoLogo) / 2, ladoDoLogo, ladoDoLogo);

  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(135, 10);
  ctx.lineTo(135, altura - 10);
  ctx.stroke();

  const barrasEm = { x: 155, y: 20, largura: 300, altura: 80 };
  ctx.drawImage(barras, barrasEm.x, barrasEm.y, barrasEm.largura, barrasEm.altura);

  ctx.fillStyle = '#1f2937';
  ctx.font = 'bold 16px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(texto, barrasEm.x + barrasEm.largura / 2, barrasEm.y + barrasEm.altura + 25);

  ctx.strokeStyle = '#d1d5db';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, largura - 2, altura - 2);

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r));
  if (!blob) throw falha();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = arquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
