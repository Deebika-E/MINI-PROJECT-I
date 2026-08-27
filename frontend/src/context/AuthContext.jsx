import { createContext, useEffect, useMemo, useState } from "react";
import { authApi } from "../services/api/authApi";
import { setTokens as cacheTokens, clearTokens, getStoredAuth } from "../services/api/tokenStore";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const stored = getStoredAuth();
  const [user, setUser] = useState(stored.user);
  const [tokens, setTokensState] = useState(stored.tokens);
  const [loading, setLoading] = useState(true);

  const setSession = ({ user: nextUser, accessToken, refreshToken }) => {
    const nextTokens = { accessToken, refreshToken };
    setUser(nextUser);
    setTokensState(nextTokens);
    cacheTokens(nextUser, nextTokens);
  };

  const login = async (payload) => {
    const response = await authApi.login(payload);
    setSession(response.data);
  };

  const signup = async (payload) => {
    const response = await authApi.signup(payload);
    setSession(response.data);
  };

  const logout = async () => {
    try {
      if (tokens?.refreshToken) {
        await authApi.logout(tokens.refreshToken);
      }
    } catch (_error) {
      // ignore logout API failures
    }
    setUser(null);
    setTokensState(null);
    clearTokens();
  };

  useEffect(() => {
    const bootstrap = async () => {
      if (!stored.tokens?.accessToken) {
        setLoading(false);
        return;
      }
      try {
        const me = await authApi.me(stored.tokens.accessToken);
        setUser(me.data);
      } catch (_error) {
        clearTokens();
        setUser(null);
        setTokensState(null);
      } finally {
        setLoading(false);
      }
    };

    bootstrap();
  }, []);

  const value = useMemo(
    () => ({
      user,
      tokens,
      loading,
      isAuthenticated: Boolean(user && tokens?.accessToken),
      login,
      signup,
      logout,
      setSession
    }),
    [user, tokens, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
