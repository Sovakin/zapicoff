'use strict';

const { sendJson, parseJsonBody, trimRequestValue } = require('../util/http');
const {
  getBootstrapStatus,
  bootstrapAdmin,
  registerUser,
  login,
  logout,
  getCurrentUser
} = require('../auth/users');
const { requireAuthenticatedUser, parseBearerToken } = require('../middleware/auth');

const register = (router) => {
  router.get('/api/auth/bootstrap-status', (_req, res) => {
    sendJson(res, 200, getBootstrapStatus());
  });

  router.post('/api/auth/bootstrap-admin', async (req, res) => {
    const body = await parseJsonBody(req);
    const result = bootstrapAdmin({
      displayName: trimRequestValue(body.displayName || body.artistName),
      email: trimRequestValue(body.email),
      password: typeof body.password === 'string' ? body.password : ''
    });
    sendJson(res, 200, result);
  });

  router.post('/api/auth/register', async (req, res) => {
    const body = await parseJsonBody(req);
    const result = registerUser({
      displayName: trimRequestValue(body.displayName),
      email: trimRequestValue(body.email),
      password: typeof body.password === 'string' ? body.password : ''
    });
    sendJson(res, 200, result);
  });

  router.post('/api/auth/login', async (req, res) => {
    const body = await parseJsonBody(req);
    const result = login({
      email: trimRequestValue(body.email),
      password: typeof body.password === 'string' ? body.password : ''
    });
    sendJson(res, 200, result);
  });

  router.post('/api/auth/logout', (req, res) => {
    const token = parseBearerToken(req);
    sendJson(res, 200, logout(token));
  });

  router.get('/api/auth/session', (req, res) => {
    const user = requireAuthenticatedUser(req);
    sendJson(res, 200, { user });
  });

  // Convenience alias used by some clients that prefer /me naming.
  router.get('/api/auth/me', (req, res) => {
    const user = requireAuthenticatedUser(req);
    sendJson(res, 200, { user });
  });
};

module.exports = { register };
