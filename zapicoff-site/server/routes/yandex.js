'use strict';

const { sendJson, trimRequestValue, httpError } = require('../util/http');
const { requireAuthenticatedUser } = require('../middleware/auth');
const { searchTrackMatches } = require('../yandex/search');

const register = (router) => {
  router.get('/api/yandex/search', async (req, res) => {
    const currentUser = requireAuthenticatedUser(req, ['artist', 'admin']);
    const title = trimRequestValue(req.requestUrl.searchParams.get('title'));
    const artistName = trimRequestValue(req.requestUrl.searchParams.get('artistName'))
      || currentUser.artistName
      || currentUser.displayName;
    const albumTitle = trimRequestValue(req.requestUrl.searchParams.get('albumTitle'));
    const ownerArtistName = trimRequestValue(req.requestUrl.searchParams.get('ownerArtistName'))
      || currentUser.artistName
      || currentUser.displayName;

    if (!title) {
      throw httpError(400, 'Track title is required');
    }

    const result = await searchTrackMatches({
      title,
      artistName,
      albumTitle,
      ownerArtistName
    });
    sendJson(res, 200, result);
  });
};

module.exports = { register };
