import { useEffect, useState } from 'react';
import { listarEmailsUsuarios } from '../services/controlapi';

export interface EmailDoUsuario {
  estado: 'carregando' | 'pronto' | 'falhou';
  email: string;
}

/**
 * O e-mail de uma pessoa. A listagem geral não o traz (dado de pessoa): só o
 * administrador lê, numa rota própria. Sem ID, é gente nova: não há o que ler.
 */
export function useEmailDoUsuario(id?: number): EmailDoUsuario {
  const [lido, setLido] = useState<EmailDoUsuario>({
    estado: id ? 'carregando' : 'pronto',
    email: '',
  });
  useEffect(() => {
    if (!id) return;
    let vivo = true;
    listarEmailsUsuarios().then(
      (lista) =>
        vivo &&
        setLido({ estado: 'pronto', email: lista.find((e) => e.user_id === id)?.email ?? '' }),
      () => vivo && setLido({ estado: 'falhou', email: '' }),
    );
    return () => {
      vivo = false;
    };
  }, [id]);
  return lido;
}
