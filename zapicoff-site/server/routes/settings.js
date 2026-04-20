'use strict';

const { sendJson, parseJsonBody } = require('../util/http');
const { requireAuthenticatedUser } = require('../middleware/auth');
const { getModEnabled, setModEnabled } = require('../settings');

const serializeSettings = () => ({
  enabled: getModEnabled()
});

const register = (router) => {
  router.get('/api/settings', (req, res) => {
    requireAuthenticatedUser(req);
    sendJson(res, 200, serializeSettings());
  });

  router.post('/api/settings', async (req, res) => {
    // Any authenticated user may toggle the global mod enabled flag —
    // product decision: user cabinet = profile + mod toggle.
    requireAuthenticatedUser(req);
    const body = await parseJsonBody(req);
    const next = body.enabled === true || body.enabled === 'true';
    setModEnabled(next);
    sendJson(res, 200, serializeSettings());
  });
};

module.exports = { register };
