import { act } from 'react';
import { assentar } from './montar';

/** Atalhos para mexer na tela montada, inclusive nas janelas (portais). */

export const texto = () => document.body.textContent ?? '';

/** Botão, ou link com cara de botão, pelo nome acessível. */
export function botao(nome: string, dentro: ParentNode = document): HTMLButtonElement {
  const achado = [...dentro.querySelectorAll<HTMLButtonElement>('button, a')].find(
    (b) => (b.getAttribute('aria-label') ?? b.textContent)?.trim() === nome,
  );
  if (!achado) throw new Error(`Sem botão "${nome}" em: ${texto()}`);
  return achado;
}
export const temBotao = (nome: string, dentro: ParentNode = document) =>
  [...dentro.querySelectorAll<HTMLButtonElement>('button, a')].some(
    (b) => (b.getAttribute('aria-label') ?? b.textContent)?.trim() === nome,
  );

export async function clicar(alvo: string | Element) {
  const el = typeof alvo === 'string' ? botao(alvo) : alvo;
  await act(async () => void el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
  await assentar();
}

/** Campo pelo rótulo visível ou `aria-label`. */
export function campo(rotulo: string): HTMLInputElement {
  const label = [...document.querySelectorAll('label')].find((l) => l.textContent === rotulo);
  const el = label?.htmlFor
    ? document.getElementById(label.htmlFor)
    : document.querySelector(`[aria-label="${rotulo}"]`);
  if (!el) throw new Error(`Sem campo "${rotulo}"`);
  return el as HTMLInputElement;
}

export async function digitar(rotulo: string, valor: string) {
  const el = campo(rotulo);
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/** Abre um seletor do kit pelo rótulo e escolhe uma opção. */
export async function escolher(rotulo: string, opcao: string) {
  await clicar(seletor(rotulo));
  const alvo = [...document.querySelectorAll('[role="option"]')].find(
    (o) => o.textContent?.trim() === opcao,
  );
  if (!alvo) throw new Error(`Sem opção "${opcao}" em "${rotulo}"`);
  await clicar(alvo);
}

export function seletor(rotulo: string): HTMLButtonElement {
  const achado = [...document.querySelectorAll<HTMLButtonElement>('button[aria-haspopup]')].find((b) => {
    const nomes = [
      b.getAttribute('aria-label'),
      ...(b.getAttribute('aria-labelledby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent),
      ...[...document.querySelectorAll('label')].filter((l) => l.htmlFor === b.id).map((l) => l.textContent),
    ];
    return nomes.includes(rotulo);
  });
  if (!achado) throw new Error(`Sem seletor "${rotulo}"`);
  return achado;
}
