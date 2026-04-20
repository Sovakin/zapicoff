'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { streamFile, getMimeType } = require('../util/media-stream');

const MIME_BY_EXT = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8'
};

const resolveStaticPath = (root, requestPath) => {
  if (!root) return null;
  const relative = requestPath.replace(/^\/+/, '');
  if (relative.includes('..')) return null;
  const absolute = path.join(root, relative);
  if (!absolute.startsWith(root)) return null;
  return absolute;
};

const createStaticHandler = (webRoot) => {
  return async (req, res, pathname) => {
    if (!webRoot || !fs.existsSync(webRoot)) {
      return false;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return false;
    }

    if (pathname.startsWith('/api/')) {
      return false;
    }

    const directHit = resolveStaticPath(webRoot, pathname === '/' ? '/index.html' : pathname);
    if (directHit && fs.existsSync(directHit) && fs.statSync(directHit).isFile()) {
      const ext = path.extname(directHit).toLowerCase();
      const headers = { 'Content-Type': MIME_BY_EXT[ext] || getMimeType(directHit) };
      if (pathname.startsWith('/assets/')) {
        headers['Cache-Control'] = 'public, max-age=31536000, immutable';
      }
      await streamFile(res, directHit, { rangeHeader: req.headers['range'], extraHeaders: headers });
      return true;
    }

    // SPA fallback — serve index.html for any non-API GET.
    const spaIndex = path.join(webRoot, 'index.html');
    if (fs.existsSync(spaIndex)) {
      await streamFile(res, spaIndex, {
        extraHeaders: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store'
        }
      });
      return true;
    }
    return false;
  };
};

module.exports = { createStaticHandler };
