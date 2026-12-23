import { useState } from 'react';
import { Checkbox, Input } from '../ui';

export interface Senhas {
  senha: string;
  confirmacao: string;
}
export const SEM_SENHA: Senhas = { senha: '', confirmacao: '' };

export function errosDeSenha({ senha, confirmacao }: Senhas): Partial<Senhas> {
  if (senha.length < 6) return { senha: 'Use pelo menos 6 caracteres' };
  return senha === confirmacao ? {} : { confirmacao: 'As senhas não são iguais' };
}

interface CamposDeSenhaProps {
  rotulo: string;
  dica?: string;
  obrigatoria?: boolean;
  valor: Senhas;
  erros: Partial<Senhas>;
  aoMudar: (senhas: Senhas, campo: keyof Senhas) => void;
}

/** Senha nova e a repetição, que nunca são as de quem está usando o navegador. */
export function CamposDeSenha({
  rotulo,
  dica,
  obrigatoria = true,
  valor,
  erros,
  aoMudar,
}: CamposDeSenhaProps) {
  const [ver, setVer] = useState(false);
  const comuns = {
    type: ver ? 'text' : 'password',
    autoComplete: 'new-password',
    className: 'max-sm:text-base',
  };
  const marca = obrigatoria ? ' *' : '';
  return (
    <>
      <Input
        {...comuns}
        label={rotulo + marca}
        hint={dica ?? 'Pelo menos 6 caracteres'}
        value={valor.senha}
        error={erros.senha}
        onChange={(e) => aoMudar({ ...valor, senha: e.target.value }, 'senha')}
      />
      <Input
        {...comuns}
        label={`Confirmar senha${marca}`}
        value={valor.confirmacao}
        error={erros.confirmacao}
        onChange={(e) => aoMudar({ ...valor, confirmacao: e.target.value }, 'confirmacao')}
      />
      <Checkbox label="Mostrar senhas" checked={ver} onChange={() => setVer(!ver)} />
    </>
  );
}
