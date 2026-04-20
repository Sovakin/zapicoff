'use strict';

const { sendJson } = require('../util/http');
const { requireAuthenticatedUser } = require('../middleware/auth');
const { getDb } = require('../db/connection');
const { listReplacements } = require('../replacements');
const { getMyArtistApplication } = require('../applications');
const { getModEnabled } = require('../settings');

const calculateReplacementStats = (items) => {
  const total = items.length;
  const exact = items.filter((item) => item.matchMode === 'trackId').length;
  const pending = total - exact;
  const exactRatio = total === 0 ? 0 : Math.round((exact / total) * 100);
  return { total, exact, pending, exactRatio };
};

const getUserStats = (currentUser) => {
  return {
    scope: 'user',
    user: currentUser,
    modEnabled: getModEnabled(),
    application: getMyArtistApplication(currentUser)
  };
};

const getArtistStats = (currentUser) => {
  const items = listReplacements(currentUser);
  return {
    scope: 'artist',
    user: currentUser,
    modEnabled: getModEnabled(),
    stats: calculateReplacementStats(items),
    recentTracks: items.slice(0, 6)
  };
};

const getAdminStats = (currentUser) => {
  const db = getDb();
  const items = listReplacements(currentUser);
  const stats = calculateReplacementStats(items);

  const usersRows = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all();
  const artistsCount = usersRows.filter((user) => user.role === 'artist').length;
  const adminsCount = usersRows.filter((user) => user.role === 'admin').length;
  const usersCount = usersRows.filter((user) => user.role === 'user').length;

  const pendingApps = db.prepare(
    "SELECT COUNT(*) AS c FROM artist_applications WHERE status = 'pending'"
  ).get();

  const topArtists = usersRows
    .filter((user) => user.role === 'artist')
    .map((user) => {
      const artistItems = items.filter((item) => item.ownerSlug === user.owner_slug);
      const artistStats = calculateReplacementStats(artistItems);
      return {
        id: user.id,
        displayName: user.display_name,
        email: user.email,
        ownerSlug: user.owner_slug,
        artistName: user.artist_name,
        tracksCount: artistStats.total,
        exactCount: artistStats.exact,
        exactRatio: artistStats.exactRatio
      };
    })
    .sort((a, b) => b.tracksCount - a.tracksCount)
    .slice(0, 6);

  return {
    scope: 'admin',
    user: currentUser,
    modEnabled: getModEnabled(),
    stats: {
      ...stats,
      artistsCount,
      adminsCount,
      usersCount,
      pendingApplications: Number(pendingApps?.c || 0)
    },
    topArtists,
    recentTracks: items.slice(0, 8)
  };
};

const register = (router) => {
  router.get('/api/stats', (req, res) => {
    const currentUser = requireAuthenticatedUser(req);
    if (currentUser.role === 'admin') {
      sendJson(res, 200, getAdminStats(currentUser));
      return;
    }
    if (currentUser.role === 'artist') {
      sendJson(res, 200, getArtistStats(currentUser));
      return;
    }
    sendJson(res, 200, getUserStats(currentUser));
  });
};

module.exports = { register };
