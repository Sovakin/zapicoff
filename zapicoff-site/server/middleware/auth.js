'use strict';

const { getCurrentUser } = require('../auth/users');
const { httpError } = require('../util/http');

const parseBearerToken = (req) => {
  const header = req.headers['authorization'] || req.headers['Authorization'];
  if (typeof header === 'string') {
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    if (match) {
      return match[1].trim();
    }
  }
  // Fallback for `<audio src="/api/media/audio/...?_t=<token>">` previews in the
  // cabinet UI — the browser cannot attach an Authorization header on native
  // <audio>. Only honoured when the req.requestUrl is available, which means
  // the router has already parsed the request.
  if (req.requestUrl && typeof req.requestUrl.searchParams?.get === 'function') {
    const queryToken = req.requestUrl.searchParams.get('_t');
    if (queryToken) {
      return String(queryToken).trim();
    }
  }
  return '';
};

const requireAuthenticatedUser = (req, role) => {
  const token = parseBearerToken(req);
  const user = getCurrentUser(token);
  if (!user) {
    throw httpError(401, 'Authentication required');
  }
  if (role) {
    const allowed = Array.isArray(role) ? role : [role];
    if (!allowed.includes(user.role)) {
      throw httpError(403, 'Forbidden');
    }
  }
  req.currentUser = user;
  req.sessionToken = token;
  return user;
};

const optionalUser = (req) => {
  const token = parseBearerToken(req);
  if (!token) {
    return null;
  }
  const user = getCurrentUser(token);
  if (user) {
    req.currentUser = user;
    req.sessionToken = token;
  }
  return user;
};

module.exports = {
  parseBearerToken,
  requireAuthenticatedUser,
  optionalUser
};
