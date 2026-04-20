'use strict';

const path = require('path');

const parseIntEnv = (value, fallback) => {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const rootDir = path.resolve(__dirname, '..');
const defaultDataDir = path.join(rootDir, 'data');

const port = parseIntEnv(process.env.PORT, 8080);
const host = process.env.HOST && process.env.HOST.trim() ? process.env.HOST.trim() : '127.0.0.1';
const publicBaseUrl = (process.env.PUBLIC_BASE_URL && process.env.PUBLIC_BASE_URL.trim())
  || `http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`;

const dbPath = process.env.DB_PATH && process.env.DB_PATH.trim()
  ? path.resolve(rootDir, process.env.DB_PATH)
  : path.join(defaultDataDir, 'zapicoff.db');

const storageDir = process.env.STORAGE_DIR && process.env.STORAGE_DIR.trim()
  ? path.resolve(rootDir, process.env.STORAGE_DIR)
  : path.join(defaultDataDir, 'storage');

const extraOrigins = (process.env.CORS_EXTRA_ORIGINS || 'http://localhost:5173')
  .split(/\s+/)
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(new Set([publicBaseUrl, ...extraOrigins]));

const rateLimitBuckets = parseIntEnv(process.env.RATE_LIMIT_BUCKETS, 2048);

const webDistDir = process.env.WEB_DIST_DIR && process.env.WEB_DIST_DIR.trim()
  ? path.resolve(rootDir, process.env.WEB_DIST_DIR)
  : path.join(rootDir, 'web', 'dist');

module.exports = {
  rootDir,
  port,
  host,
  publicBaseUrl,
  dbPath,
  storageDir,
  webDistDir,
  allowedOrigins,
  rateLimitBuckets,
  sessionTtlMs: 30 * 24 * 60 * 60 * 1000,
  maxUploadBytes: 50 * 1024 * 1024
};
