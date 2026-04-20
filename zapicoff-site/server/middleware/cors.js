'use strict';

const { allowedOrigins } = require('../config');

const DEFAULT_ALLOWED_HEADERS = 'authorization, content-type, if-none-match, range';
const DEFAULT_EXPOSE_HEADERS = 'content-length, content-range, etag';

const applyCorsHeaders = (req, res) => {
  const origin = req.headers.origin;

  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else if (!origin) {
    // Requests without Origin header (mod-runtime, curl) — allow openly,
    // auth is already Bearer-based so CORS is not a security boundary here.
    res.setHeader('Access-Control-Allow-Origin', '*');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', DEFAULT_ALLOWED_HEADERS);
  res.setHeader('Access-Control-Expose-Headers', DEFAULT_EXPOSE_HEADERS);
  res.setHeader('Access-Control-Max-Age', '86400');
};

const handlePreflight = (req, res) => {
  if (req.method !== 'OPTIONS') {
    return false;
  }
  applyCorsHeaders(req, res);
  res.statusCode = 204;
  res.end();
  return true;
};

module.exports = {
  applyCorsHeaders,
  handlePreflight
};
