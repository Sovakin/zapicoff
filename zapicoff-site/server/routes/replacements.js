'use strict';

const { sendJson, parseJsonBody, trimRequestValue } = require('../util/http');
const { requireAuthenticatedUser } = require('../middleware/auth');
const { parseMultipartBody } = require('../util/multipart');
const { maxUploadBytes } = require('../config');
const {
  listReplacements,
  upsertReplacement,
  deleteReplacement,
  bindTrackId
} = require('../replacements');

const register = (router) => {
  router.get('/api/replacements', (req, res) => {
    const currentUser = requireAuthenticatedUser(req, ['artist', 'admin']);
    const ownerSlug = trimRequestValue(req.requestUrl.searchParams.get('ownerSlug')) || undefined;
    sendJson(res, 200, { items: listReplacements(currentUser, { ownerSlug }) });
  });

  router.post('/api/replacements/upload', async (req, res) => {
    const currentUser = requireAuthenticatedUser(req, ['artist', 'admin']);
    const { fields, files } = await parseMultipartBody(req, { maxBytes: maxUploadBytes });
    const item = upsertReplacement(currentUser, { fields, files });
    sendJson(res, 200, { item });
  });

  router.delete('/api/replacements/:id', (req, res) => {
    const currentUser = requireAuthenticatedUser(req, ['artist', 'admin']);
    sendJson(res, 200, deleteReplacement(currentUser, req.params.id));
  });

  router.patch('/api/replacements/:id/bind-track-id', async (req, res) => {
    const currentUser = requireAuthenticatedUser(req, ['artist', 'admin']);
    const body = await parseJsonBody(req);
    sendJson(res, 200, {
      item: bindTrackId(currentUser, req.params.id, {
        trackId: trimRequestValue(body.trackId)
      })
    });
  });
};

module.exports = { register };
