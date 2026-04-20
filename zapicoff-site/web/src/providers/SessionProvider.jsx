import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { api } from '../lib/api';
import { clearToken, getStoredToken, storeToken } from '../lib/session-storage';
import { ApiError } from '../lib/http';

const SessionContext = createContext(null);

const STATUS = { idle: 'idle', loading: 'loading', ready: 'ready', unauthenticated: 'unauthenticated' };

export const SessionProvider = ({ children }) => {
  const [token, setToken] = useState(() => getStoredToken());
  const [currentUser, setCurrentUser] = useState(null);
  const [status, setStatus] = useState(token ? STATUS.loading : STATUS.unauthenticated);
  const mounted = useRef(true);

  useEffect(() => () => { mounted.current = false; }, []);

  const refresh = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      if (mounted.current) {
        setCurrentUser(null);
        setStatus(STATUS.unauthenticated);
      }
      return null;
    }
    try {
      const { user } = await api.session(activeToken);
      if (mounted.current) {
        setCurrentUser(user);
        setStatus(STATUS.ready);
      }
      return user;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearToken();
        if (mounted.current) {
          setToken('');
          setCurrentUser(null);
          setStatus(STATUS.unauthenticated);
        }
      }
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const onFocus = () => {
      if (getStoredToken()) {
        refresh();
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  const login = useCallback(async (credentials) => {
    const result = await api.login(credentials);
    storeToken(result.token);
    setToken(result.token);
    setCurrentUser(result.user);
    setStatus(STATUS.ready);
    return result;
  }, []);

  const register = useCallback(async (payload) => {
    const result = await api.register(payload);
    storeToken(result.token);
    setToken(result.token);
    setCurrentUser(result.user);
    setStatus(STATUS.ready);
    return result;
  }, []);

  const bootstrap = useCallback(async (payload) => {
    const result = await api.bootstrapAdmin(payload);
    storeToken(result.token);
    setToken(result.token);
    setCurrentUser(result.user);
    setStatus(STATUS.ready);
    return result;
  }, []);

  const logout = useCallback(async () => {
    const activeToken = getStoredToken();
    clearToken();
    setToken('');
    setCurrentUser(null);
    setStatus(STATUS.unauthenticated);
    if (activeToken) {
      try {
        await api.logout(activeToken);
      } catch {
        /* ignore */
      }
    }
  }, []);

  const value = useMemo(() => ({
    token,
    currentUser,
    status,
    login,
    register,
    bootstrap,
    logout,
    refresh
  }), [token, currentUser, status, login, register, bootstrap, logout, refresh]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};

export const useSession = () => {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return ctx;
};
