import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { login as apiLogin, getMe, trocarTicketSso } from '../services/controlapi';
import { TICKET_INVALIDO } from '../lib/sso';

type AuthContextType = {
  user: { id: number; username: string; role: string } | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  /** Login com Microsoft: troca o ticket da volta. `true` se entrou. */
  entrarComTicket: (ticket: string) => Promise<boolean>;
  logout: () => void;
  error: string | null;
};

export const AuthContext = createContext<AuthContextType>(
  {} as AuthContextType,
);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<{
    id: number;
    username: string;
    role: string;
  } | null>(null);
  // Lido já na criação (e não só no useEffect) para os contexts de dados, que
  // são recriados quando o token muda (main.tsx), não carregarem duas vezes.
  const [token, setToken] = useState<string | null>(() => {
    const salvo = localStorage.getItem('access_token');
    const completo =
      localStorage.getItem('id') &&
      localStorage.getItem('username') &&
      localStorage.getItem('role');
    return salvo && completo ? salvo : null;
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Carrega dados do localStorage na primeira renderização
  useEffect(() => {
    const savedToken = localStorage.getItem('access_token');
    const savedId = localStorage.getItem('id');
    const savedUsername = localStorage.getItem('username');
    const savedRole = localStorage.getItem('role');

    if (savedToken && savedId && savedUsername && savedRole) {
      setUser({
        id: Number(savedId),
        username: savedUsername,
        role: savedRole,
      });
      setToken(savedToken);
    }
    setLoading(false);
  }, []);

  // Um caminho só para entrar, por senha ou por ticket da Microsoft: muda só
  // como o token é obtido e como o erro é dito. O resto (/me, localStorage,
  // estado) é o mesmo, para as duas formas nunca divergirem.
  const entrar = async (
    obterToken: () => Promise<{ access_token: string }>,
    traduzirErro: (err: any) => string,
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);

    try {
      const { access_token } = await obterToken(); // já grava o token
      setToken(access_token);

      const me = await getMe();
      const { id, username: userNameFromAPI, role, setor_id } = me;
      const roleName = typeof role === 'string' ? role : role?.name || '';

      localStorage.setItem('id', id.toString());
      localStorage.setItem('username', userNameFromAPI);
      localStorage.setItem('role', roleName);
      localStorage.setItem('setor_id', setor_id?.toString() || '');

      setUser({ id, username: userNameFromAPI, role: roleName });
      return true;
    } catch (err: any) {
      setError(traduzirErro(err));
      return false;
    } finally {
      setLoading(false);
    }
  };

  const login = async (username: string, password: string) => {
    await entrar(
      () => apiLogin(username, password),
      (err) => {
        if (!err.response) return 'Erro de conexão com o servidor.';
        if (err.response.status === 401) return 'Usuário ou senha incorretos.';
        // A API diz quanto esperar.
        if (err.response.status === 429)
          return err.response.data?.detail || 'Muitas tentativas. Tente mais tarde.';
        if (err.response.status >= 500)
          return 'Erro no servidor. Tente novamente mais tarde.';
        return 'Erro ao realizar login. Verifique os dados e tente novamente.';
      },
    );
  };

  const entrarComTicket = (ticket: string) =>
    entrar(
      () => trocarTicketSso(ticket),
      (err) => (err.response ? TICKET_INVALIDO : 'Erro de conexão com o servidor.'),
    );

  // Função de logout
  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('username');
    localStorage.removeItem('role');
    localStorage.removeItem('id');
    localStorage.removeItem('setor_id'); // 🆕 ADICIONAR ESTA LINHA
    setUser(null);
    setToken(null);
    setError(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, entrarComTicket, logout, error }}
    >
      {children}
    </AuthContext.Provider>
  );
};
