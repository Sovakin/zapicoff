import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { api } from '../lib/api';
import { useSession } from './SessionProvider';
import { useToast } from './ToastProvider';

const SettingsContext = createContext(null);

export const SettingsProvider = ({ children }) => {
  const { token, currentUser } = useSession();
  const toast = useToast();
  const [enabled, setEnabled] = useState(true);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const { enabled: next } = await api.getSettings(token);
      setEnabled(!!next);
    } catch (error) {
      /* ignore */
    }
  }, [token]);

  useEffect(() => {
    if (currentUser) {
      refresh();
    }
  }, [currentUser, refresh]);

  const toggle = useCallback(async (next) => {
    if (!token) return;
    setBusy(true);
    try {
      const { enabled: applied } = await api.setSettings(token, { enabled: next });
      setEnabled(!!applied);
      toast.success(applied ? 'Мод включён на всех устройствах' : 'Мод выключен на всех устройствах');
    } catch (error) {
      toast.error(error.message || 'Не удалось изменить состояние мода');
    } finally {
      setBusy(false);
    }
  }, [token, toast]);

  const value = useMemo(() => ({ enabled, busy, refresh, toggle }), [enabled, busy, refresh, toggle]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};

export const useSettings = () => {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return ctx;
};
