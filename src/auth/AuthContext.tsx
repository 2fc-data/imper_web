import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  cadastrar as apiCadastrar,
  login as apiLogin,
  logout as apiLogout,
  type CadastroInput,
  fetchMe,
  initializeCsrf,
} from '../lib/api';

interface User {
  id: number;
  nome: string;
  email: string;
  papel: string;
  papeis: string[];
  permissoes: string[];
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, senha: string) => Promise<User>;
  cadastrar: (
    input: CadastroInput,
  ) => Promise<{ user: User | null; pendente: boolean }>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    Promise.resolve()
      .then(initializeCsrf)
      .then(fetchMe)
      .then(setUser)
      .catch(() => apiLogout())
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, senha: string) => {
    const data = await apiLogin(email, senha);
    setUser(data.user);
    return data.user;
  }, []);

  const cadastrar = useCallback(async (input: CadastroInput) => {
    const data = await apiCadastrar(input);
    if (data.pendenteAtivacao) {
      apiLogout();
      return { user: null, pendente: true };
    }
    setUser(data.user);
    return { user: data.user, pendente: false };
  }, []);

  const logout = useCallback(() => {
    apiLogout();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await fetchMe();
    setUser(me);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, cadastrar, logout, refreshUser }),
    [user, loading, login, cadastrar, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}
