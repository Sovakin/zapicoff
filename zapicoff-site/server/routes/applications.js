'use strict';

const { sendJson, parseJsonBody, trimRequestValue } = require('../util/http');
const { requireAuthenticatedUser } = require('../middleware/auth');
const {
  submitArtistApplication,
  getMyArtistApplication,
  listArtistApplications,
  decideArtistApplication
} = require('../applications');

const register = (router) => {
  router.post('/api/artist-applications', async (req, res) => {
    const currentUser = requireAuthenticatedUser(req, 'user');
    const body = await parseJsonBody(req);
    const item = submitArtistApplication(currentUser, {
      artistName: trimRequestValue(body.artistName),
      bio: trimRequestValue(body.bio),
      portfolioUrl: trimRequestValue(body.portfolioUrl)
    });
    sendJson(res, 200, { item });
  });

  router.get('/api/artist-applications/me', (req, res) => {
    const currentUser = requireAuthenticatedUser(req, 'user');
    sendJson(res, 200, { item: getMyArtistApplication(currentUser) });
  });

  router.get('/api/admin/artist-applications', (req, res) => {
    requireAuthenticatedUser(req, 'admin');
    const status = trimRequestValue(req.requestUrl.searchParams.get('status')) || undefined;
    sendJson(res, 200, { items: listArtistApplications({ status }) });
  });

  router.post('/api/admin/artist-applications/:id/approve', async (req, res) => {
    const adminUser = requireAuthenticatedUser(req, 'admin');
    const body = await parseJsonBody(req);
    const result = decideArtistApplication(adminUser, req.params.id, {
      decision: 'approved',
      note: trimRequestValue(body.note),
      ownerSlug: trimRequestValue(body.ownerSlug)
    });
    sendJson(res, 200, result);
  });

  router.post('/api/admin/artist-applications/:id/reject', async (req, res) => {
    const adminUser = requireAuthenticatedUser(req, 'admin');
    const body = await parseJsonBody(req);
    const result = decideArtistApplication(adminUser, req.params.id, {
      decision: 'rejected',
      note: trimRequestValue(body.note)
    });
    sendJson(res, 200, result);
  });
};

module.exports = { register };
