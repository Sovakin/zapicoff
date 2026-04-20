'use strict';

const METHODS = ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'];

const buildMatcher = (pattern) => {
  if (pattern instanceof RegExp) {
    return { regex: pattern, keys: [] };
  }
  const keys = [];
  const source = String(pattern)
    .replace(/\/+$/, '')
    .replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (_match, name) => {
      keys.push(name);
      return '([^/]+)';
    });
  const regex = new RegExp(`^${source.replace(/\//g, '\\/')}\\/?$`);
  return { regex, keys };
};

const createRouter = () => {
  const routes = Object.fromEntries(METHODS.map((method) => [method, []]));

  const register = (method, pattern, handler) => {
    routes[method].push({ ...buildMatcher(pattern), handler });
  };

  const api = {
    register,
    match: (method, pathname) => {
      const entries = routes[method] || [];
      for (const entry of entries) {
        const match = entry.regex.exec(pathname);
        if (match) {
          const params = {};
          entry.keys.forEach((key, index) => {
            params[key] = decodeURIComponent(match[index + 1] || '');
          });
          return { handler: entry.handler, params };
        }
      }
      return null;
    }
  };

  for (const method of METHODS) {
    api[method.toLowerCase()] = (pattern, handler) => register(method, pattern, handler);
  }

  return api;
};

module.exports = { createRouter };
