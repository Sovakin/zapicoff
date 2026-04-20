'use strict';

// Local audio cache for the mod runtime. On first match the rule's audio
// file is fetched from the SaaS with Bearer auth and stored here; subsequent
// plays return the local path and the Yandex player never sees the remote
// URL (so the token never leaks into renderer/network logs).

const fs = require('node:fs');
const https = require('node:https');
const http = require('node:http');
const path = require('node:path');
const crypto = require('node:crypto');

const electronLog = require('electron-log');

const {
  mediaCacheAudioDir,
  mediaCacheCoversDir,
  maxMediaCacheBytes,
  apiBase,
  LOCAL_MEDIA_HOST,
  MOD_SCHEME
} = require('./mod-runtime-config');

const logger = electronLog.scope('TrackReplacementMedia');

const inFlight = new Map();

const sanitizeFileName = (value) => String(value || '')
  .split(/[\\/]/)
  .pop()
  .replace(/[^\p{L}\p{N}._-]+/gu, '_');

const pickClient = (url) => (url.protocol === 'https:' ? https : http);

const ensureParentDir = (filePath) => {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

const download = (url, headers) => new Promise((resolve, reject) => {
  const parsed = new URL(url);
  const request = pickClient(parsed).get(parsed, { headers }, (response) => {
    if (response.statusCode && (response.statusCode >= 300 && response.statusCode < 400) && response.headers.location) {
      const nextUrl = new URL(response.headers.location, parsed).toString();
      response.resume();
      download(nextUrl, headers).then(resolve, reject);
      return;
    }
    if (!response.statusCode || response.statusCode < 200 || response.statusCode >= 300) {
      response.resume();
      reject(Object.assign(new Error(`media fetch failed with ${response.statusCode}`), {
        statusCode: response.statusCode
      }));
      return;
    }
    const chunks = [];
    response.on('data', (chunk) => chunks.push(chunk));
    response.on('end', () => resolve(Buffer.concat(chunks)));
    response.on('error', reject);
  });
  request.on('error', reject);
});

const pathFor = (kind, key) => {
  const base = kind === 'audio' ? mediaCacheAudioDir : mediaCacheCoversDir;
  return path.join(base, sanitizeFileName(key));
};

const isCached = (kind, key) => {
  if (!key) return false;
  try {
    const filePath = pathFor(kind, key);
    return fs.existsSync(filePath) && fs.statSync(filePath).size > 0;
  } catch {
    return false;
  }
};

const writeAtomic = (filePath, buffer) => {
  ensureParentDir(filePath);
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, buffer);
  fs.renameSync(tmp, filePath);
};

const ensureLocal = async (kind, key, token) => {
  if (!key) {
    throw new Error('Missing media key');
  }
  const filePath = pathFor(kind, key);
  if (isCached(kind, key)) {
    try {
      fs.utimesSync(filePath, new Date(), new Date());
    } catch {
      /* ignore touch errors */
    }
    return filePath;
  }

  const inflightKey = `${kind}:${key}`;
  if (inFlight.has(inflightKey)) {
    return inFlight.get(inflightKey);
  }

  const promise = (async () => {
    const url = `${apiBase}/api/media/${kind === 'audio' ? 'audio' : 'covers'}/${encodeURIComponent(key)}`;
    const headers = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    try {
      const buffer = await download(url, headers);
      writeAtomic(filePath, buffer);
      logger.info('Cached media from SaaS', { kind, key, size: buffer.length });
      lruEvict().catch(() => {});
      return filePath;
    } finally {
      inFlight.delete(inflightKey);
    }
  })();

  inFlight.set(inflightKey, promise);
  return promise;
};

const listFiles = (dir) => {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).map((name) => {
    const filePath = path.join(dir, name);
    try {
      const stat = fs.statSync(filePath);
      return { path: filePath, size: stat.size, atime: stat.atimeMs };
    } catch {
      return null;
    }
  }).filter(Boolean);
};

const lruEvict = async () => {
  const files = [...listFiles(mediaCacheAudioDir), ...listFiles(mediaCacheCoversDir)];
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes <= maxMediaCacheBytes) {
    return;
  }

  files.sort((left, right) => left.atime - right.atime);
  let remaining = totalBytes;
  for (const file of files) {
    if (remaining <= maxMediaCacheBytes) break;
    try {
      fs.unlinkSync(file.path);
      remaining -= file.size;
      logger.info('Evicted cached media', { path: file.path, size: file.size });
    } catch (error) {
      logger.warn('Cannot evict cached media', error);
    }
  }
};

const resolveLocalMediaUrl = (kind, key) => {
  const fileName = sanitizeFileName(key);
  if (!fileName) return null;
  const subdir = kind === 'audio' ? 'audio' : 'covers';
  return `${MOD_SCHEME}://${LOCAL_MEDIA_HOST}/${subdir}/${encodeURIComponent(fileName)}`;
};

const resolveLocalMediaPath = (kind, fileName) => {
  if (!fileName) return null;
  const safe = sanitizeFileName(fileName);
  if (kind === 'audio') {
    return path.join(mediaCacheAudioDir, safe);
  }
  if (kind === 'covers' || kind === 'cover') {
    return path.join(mediaCacheCoversDir, safe);
  }
  return null;
};

module.exports = {
  ensureLocal,
  isCached,
  pathFor,
  resolveLocalMediaUrl,
  resolveLocalMediaPath,
  lruEvict
};
