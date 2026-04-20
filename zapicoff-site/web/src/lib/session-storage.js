import { SESSION_KEY } from '../config/constants';

export const getStoredToken = () => {
  try {
    return window.localStorage.getItem(SESSION_KEY) || '';
  } catch {
    return '';
  }
};

export const storeToken = (token) => {
  try {
    window.localStorage.setItem(SESSION_KEY, token);
  } catch {
    /* ignore quota/sandbox errors */
  }
};

export const clearToken = () => {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
};
