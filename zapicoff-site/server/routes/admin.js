'use strict';

const { sendJson, parseJsonBody, trimRequestValue } = require('../util/http');
const { requireAuthenticatedUser } = require('../middleware/auth');
const { listUsers, createUserByAdmin } = require('../auth/users');

const register = (router) => {
  router.get('/api/admin/users', (req, res) => {
    requireAuthenticatedUser(req, 'admin');
    sendJson(res, 200, { items: listUsers() });
  });

  router.post('/api/admin/users', async (req, res) => {
    const adminUser = requireAuthenticatedUser(req, 'admin');
    const body = await parseJsonBody(req);
    const item = createUserByAdmin(adminUser, {
      role: trimRequestValue(body.role) || 'artist',
      displayName: trimRequestValue(body.displayName || body.artistName),
      artistName: trimRequestValue(body.artistName),
      email: trimRequestValue(body.email),
      password: typeof body.password === 'string' ? body.password : '',
      ownerSlug: trimRequestValue(body.ownerSlug)
    });
    sendJson(res, 200, { item });
  });
};

module.exports = { register };
