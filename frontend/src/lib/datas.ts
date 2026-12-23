/** Datas em pt-BR. Vazio ou inválido vira travessão. */

const VAZIO = '—';

/**
 * Data sem hora (`AAAA-MM-DD`), como a de aquisição. Não passa por `new Date`,
 * que leria meia-noite em Londres e mostraria o dia anterior no Brasil.
 */
export function dataPura(data?: string | null): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(data ?? '');
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : VAZIO;
}

/** Momento com hora, no fuso de quem lê. */
export function dataEHora(data?: string | null): string {
  const momento = new Date(data ?? '');
  return Number.isNaN(momento.getTime())
    ? VAZIO
    : momento.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
}
