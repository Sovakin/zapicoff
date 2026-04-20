'use strict';

const { sendJson } = require('../util/http');

const register = (router) => {
  router.get('/api/health', (_req, res) => {
    sendJson(res, 200, {
      ok: true,
      service: 'zapicoff-site',
      now: new Date().toISOString()
    });
  });
};

module.exports = { register };
