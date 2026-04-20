'use strict';

const { streamFile } = require('../util/media-stream');
const { requireAuthenticatedUser } = require('../middleware/auth');
const { resolvePath, exists } = require('../storage/fs-storage');
const { sendError } = require('../util/http');

const register = (router) => {
  // Audio is Bearer-gated: only authenticated sessions (web cabinet or mod
  // device token) may fetch. This keeps upload URLs private so the stored
  // object keys aren't trivially scraped.
  router.get('/api/media/audio/:key', (req, res) => {
    requireAuthenticatedUser(req);
    const { key } = req.params;
    if (!key || !exists('audio', key)) {
      sendError(res, 404, 'Audio not found');
      return;
    }
    return streamFile(res, resolvePath('audio', key), {
      rangeHeader: req.headers['range'],
      extraHeaders: {
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  });

  // Covers are effectively public preview art — no secret value in hiding them,
  // and the cabinet UI would need to serve them from plain <img> tags anyway.
  router.get('/api/media/covers/:key', (req, res) => {
    const { key } = req.params;
    if (!key || !exists('cover', key)) {
      sendError(res, 404, 'Cover not found');
      return;
    }
    return streamFile(res, resolvePath('cover', key), {
      rangeHeader: req.headers['range'],
      extraHeaders: {
        'Cache-Control': 'public, max-age=3600'
      }
    });
  });
};

module.exports = { register };
