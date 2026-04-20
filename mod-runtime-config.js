'use strict';

// Minimal mod-side configuration. Replaces the legacy mod-config.js that
// used to also own local JSON storage for rules and accounts. Since the
// SaaS backend now owns that data, this file just exposes filesystem paths
// and the remote API base URL.

const fs = require('node:fs');
const path = require('node:path');

let electron;
try {
  electron = require('electron');
} catch {
  electron = null;
}

const LOCAL_MEDIA_HOST = 'local-media';
const REPLACE_API_HOST = 'replace-file-info';
const MOD_SCHEME = 'music-mod';

const resolveStorageRoot = () => {
  if (process.env.TRACK_REPLACEMENT_STORAGE_DIR) {
    return path.resolve(process.env.TRACK_REPLACEMENT_STORAGE_DIR);
  }
  try {
    if (electron && electron.app && typeof electron.app.getPath === 'function') {
      return path.join(electron.app.getPath('userData'), 'track-replacement-mod');
    }
  } catch {
    // ignore — fall through to APPDATA fallback
  }
  const appData = process.env.APPDATA || path.join(process.env.USERPROFILE || process.cwd(), 'AppData', 'Roaming');
  return path.join(appData, 'YandexMusic', 'track-replacement-mod');
};

const storageDir = resolveStorageRoot();
const deviceStorePath = path.join(storageDir, 'device.json');
const rulesCachePath = path.join(storageDir, 'rules-cache.json');
const mediaCacheDir = path.join(storageDir, 'media-cache');
const mediaCacheAudioDir = path.join(mediaCacheDir, 'audio');
const mediaCacheCoversDir = path.join(mediaCacheDir, 'covers');

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

ensureDir(storageDir);
ensureDir(mediaCacheDir);
ensureDir(mediaCacheAudioDir);
ensureDir(mediaCacheCoversDir);

const apiBase = (process.env.ZAPICOFF_API_BASE || 'https://zapicoff.site').replace(/\/+$/, '');

module.exports = {
  // Constants shared with mod-runtime.js
  LOCAL_MEDIA_HOST,
  REPLACE_API_HOST,
  MOD_SCHEME,

  // Paths
  storageDir,
  deviceStorePath,
  rulesCachePath,
  mediaCacheDir,
  mediaCacheAudioDir,
  mediaCacheCoversDir,

  // Remote config
  apiBase,
  refreshIntervalMs: 10 * 60 * 1000,
  maxMediaCacheBytes: 1024 * 1024 * 1024,

  ensureDir
};
