import { it, expect } from 'vitest';
import { mensagemDeErro, Recusa } from './erros';

const comDetail = (detail: unknown) => ({ response: { data: { detail } } });

it('usa o texto da API e, sem texto, a mensagem padrão', () => {
  expect(mensagemDeErro(comDetail('Série repetida'), 'Padrão')).toBe('Série repetida');
  // Validação do FastAPI: lista de objetos, que derrubaria a tela se exibida.
  expect(mensagemDeErro(comDetail([{ msg: 'field required' }]), 'Padrão')).toBe('Padrão');
  expect(mensagemDeErro(comDetail(''), 'Padrão')).toBe('Padrão');
  expect(mensagemDeErro(new Error('Network Error'), 'Padrão')).toBe('Padrão');
  expect(mensagemDeErro(undefined, 'Padrão')).toBe('Padrão');
  expect(mensagemDeErro(new Recusa('Já foi decidida.'), 'Padrão')).toBe('Já foi decidida.');
});
