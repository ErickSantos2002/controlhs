/** Recusa que o próprio front percebeu, já em texto para a pessoa ler. */
export class Recusa extends Error {}

/**
 * O motivo que a API mandou, se for texto. Em erro de validação o `detail` é
 * uma lista de objetos, que não serve para mostrar a ninguém.
 */
export function mensagemDeErro(err: unknown, padrao: string): string {
  if (err instanceof Recusa) return err.message;
  const detail = (err as { response?: { data?: { detail?: unknown } } } | undefined)?.response?.data
    ?.detail;
  return typeof detail === 'string' && detail ? detail : padrao;
}
