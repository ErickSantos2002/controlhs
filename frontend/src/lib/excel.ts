import * as XLSX from 'xlsx';

/** Baixa as linhas numa planilha, como `nome_AAAA-MM-DD.xlsx`. */
export function baixarExcel(linhas: object[], aba: string, nome: string) {
  const pasta = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(pasta, XLSX.utils.json_to_sheet(linhas), aba);
  XLSX.writeFile(pasta, `${nome}_${new Date().toLocaleDateString('sv-SE')}.xlsx`);
}
