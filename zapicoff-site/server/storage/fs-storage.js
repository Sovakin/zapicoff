'use strict';

const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const { storageDir } = require('../config');
const {
  IMAGE_EXTENSIONS_BY_TYPE,
  AUDIO_EXTENSIONS_BY_TYPE,
  AUDIO_CODECS_BY_EXTENSION
} = require('../util/multipart');

const KIND_DIRS = {
  audio: 'audio',
  cover: 'covers'
};

const ensureKindDir = (kind) => {
  const dir = KIND_DIRS[kind];
  if (!dir) {
    throw new Error(`Unknown storage kind ${kind}`);
  }
  const abs = path.join(storageDir, dir);
  if (!fs.existsSync(abs)) {
    fs.mkdirSync(abs, { recursive: true });
  }
  return abs;
};

const sanitizeFileName = (name) => String(name || '')
  .split(/[\\/]/)
  .pop()
  .replace(/[^\p{L}\p{N}._-]+/gu, '_');

const resolveExtension = (kind, file) => {
  const original = path.extname(sanitizeFileName(file.filename)).toLowerCase();
  if (original) {
    return original;
  }
  if (kind === 'audio') {
    return AUDIO_EXTENSIONS_BY_TYPE[file.contentType] || '.bin';
  }
  return IMAGE_EXTENSIONS_BY_TYPE[file.contentType] || '.bin';
};

const putBuffer = (kind, file) => {
  const dir = ensureKindDir(kind);
  const ext = resolveExtension(kind, file);
  const key = `${Date.now()}-${randomUUID()}${ext}`;
  const abs = path.join(dir, key);
  fs.writeFileSync(abs, file.buffer);
  return {
    key,
    absolutePath: abs,
    size: file.buffer.length,
    extension: ext,
    codec: kind === 'audio' ? (AUDIO_CODECS_BY_EXTENSION[ext] || null) : null
  };
};

const resolvePath = (kind, key) => {
  const dir = ensureKindDir(kind);
  const abs = path.join(dir, key);
  const relative = path.relative(dir, abs);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Invalid storage key');
  }
  return abs;
};

const exists = (kind, key) => {
  if (!key) {
    return false;
  }
  try {
    return fs.existsSync(resolvePath(kind, key));
  } catch {
    return false;
  }
};

const stat = (kind, key) => fs.statSync(resolvePath(kind, key));

const createReadStream = (kind, key, options) => fs.createReadStream(resolvePath(kind, key), options);

const remove = (kind, key) => {
  if (!key) {
    return;
  }
  try {
    fs.unlinkSync(resolvePath(kind, key));
  } catch {
    // ignore — best-effort cleanup
  }
};

module.exports = {
  ensureKindDir,
  putBuffer,
  resolvePath,
  exists,
  stat,
  createReadStream,
  remove,
  sanitizeFileName
};
