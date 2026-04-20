'use strict';

const crypto = require('crypto');

const { sendJson, sendEmpty } = require('../util/http');
const { requireAuthenticatedUser } = require('../middleware/auth');
const { getActiveRulesSnapshot } = require('../replacements');
const { getModEnabled } = require('../settings');

// Stable digest over the (id, updatedAt, audioKey) tuples — mod clients poll with
// If-None-Match to avoid re-downloading the rule list when nothing changed.
const computeEtag = (enabled, rules) => {
  const hash = crypto.createHash('sha256');
  hash.update(enabled ? '1' : '0');
  for (const rule of rules) {
    hash.update(rule.id);
    hash.update('|');
    hash.update(rule.updatedAt || '');
    hash.update('|');
    hash.update(rule.audioKey || '');
    hash.update('|');
    hash.update(rule.trackId || '');
    hash.update('\n');
  }
  return `W/"${hash.digest('hex')}"`;
};

const register = (router) => {
  router.get('/api/rules/active', (req, res) => {
    // Any authenticated user may read the rule list — the mod client uses
    // the device session token to call this endpoint.
    requireAuthenticatedUser(req);
    const enabled = getModEnabled();
    const rules = enabled ? getActiveRulesSnapshot() : [];
    const etag = computeEtag(enabled, rules);

    const incoming = req.headers['if-none-match'];
    if (incoming && incoming === etag) {
      sendEmpty(res, 304, { ETag: etag });
      return;
    }

    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'private, no-cache');
    sendJson(res, 200, {
      enabled,
      etag,
      rules
    });
  });
};

module.exports = { register };
