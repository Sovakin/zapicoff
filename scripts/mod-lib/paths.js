'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DEFAULT_YM_DIR = process.env.LOCALAPPDATA
  ? path.join(process.env.LOCALAPPDATA, 'Programs', 'YandexMusic')
  : 'C:\\Users\\Default\\AppData\\Local\\Programs\\YandexMusic';

const STORAGE_DIR_OVERRIDE = process.env.TRACK_REPLACEMENT_STORAGE_DIR || null;
const DEFAULT_STORAGE_DIR = STORAGE_DIR_OVERRIDE
  || (process.env.APPDATA
    ? path.join(process.env.APPDATA, 'YandexMusic', 'track-replacement-mod')
    : path.join(os.homedir(), 'AppData', 'Roaming', 'YandexMusic', 'track-replacement-mod'));

// Files that are copied into the unpacked app.asar tree on install.
// Relative to the project root (= the mod source directory).
const MOD_FILES_AT_ROOT = [
  'index.js',
  'preload.js',
  'mod-runtime.js',
  'mod-runtime-config.js',
  'mod-device-auth.js',
  'mod-site-client.js',
  'mod-media-cache.js',
  'mod-media.js',
  'mod-client-controls.js',
  'mod-server.js',
];
const MOD_DIRS_AT_ROOT = [];

function resolveYandexMusicPaths(ymDir = DEFAULT_YM_DIR) {
  const resourcesDir = path.join(ymDir, 'resources');
  return {
    ymDir,
    resourcesDir,
    asarPath: path.join(resourcesDir, 'app.asar'),
    asarBackupPath: path.join(resourcesDir, 'app.asar.bak'),
    asarUnpackedDir: path.join(resourcesDir, 'app.asar.unpacked'),
    exePath: path.join(ymDir, 'Яндекс Музыка.exe'),
  };
}

function resolveStoragePaths(storageDir = DEFAULT_STORAGE_DIR) {
  return {
    storageDir,
    markerPath: path.join(storageDir, 'installed.json'),
    logPath: path.join(storageDir, 'mod-cli.log'),
    guardianShimPath: path.join(storageDir, 'guardian-shim.vbs'),
    guardianTaskXmlPath: path.join(storageDir, 'guardian-task.xml'),
  };
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function fileExists(p) {
  try {
    fs.accessSync(p, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function resolveDefaultSourceDir() {
  // scripts/mod-lib/paths.js → project root is two levels up.
  return path.resolve(__dirname, '..', '..');
}

module.exports = {
  DEFAULT_YM_DIR,
  DEFAULT_STORAGE_DIR,
  MOD_FILES_AT_ROOT,
  MOD_DIRS_AT_ROOT,
  ensureDir,
  fileExists,
  resolveDefaultSourceDir,
  resolveStoragePaths,
  resolveYandexMusicPaths,
};
