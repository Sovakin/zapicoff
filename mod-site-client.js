'use strict';

// HTTP client for the remote SaaS. The mod runtime talks to it from the
// main process only — renderer never sees the Bearer token. Handles login,
// rule list refresh with ETag, auto-bind trackId, and settings.

const fs = require('node:fs');
const https = require('node:https');
const http = require('node:http');
const electronLog = require('electron-log');

const {
  apiBase,
  rulesCachePath,
  refreshIntervalMs
} = require('./mod-runtime-config');
const { loadDeviceSession, saveDeviceSession, clearDeviceSession, currentToken } = require('./mod-device-auth');

const logger = electronLog.scope('TrackReplacementSiteClient');

let lastSnapshot = null;
let refreshTimer = null;
let refreshing = false;

const pickClient = (url) => (url.protocol === 'https:' ? https : http);

const httpRequest = (method, pathname, { token, body, etag } = {}) => new Promise((resolve, reject) => {
  const url = new URL(apiBase + pathname);
  const payload = body !== undefined ? Buffer.from(JSON.stringify(body), 'utf8') : null;
  const headers = {
    accept: 'application/json'
  };
  if (token) headers.authorization = `Bearer ${token}`;
  if (payload) {
    headers['content-type'] = 'application/json; charset=utf-8';
    headers['content-length'] = String(payload.length);
  }
  if (etag) headers['if-none-match'] = etag;

  const request = pickClient(url).request({
    method,
    protocol: url.protocol,
    hostname: url.hostname,
    port: url.port,
    path: url.pathname + url.search,
    headers
  }, (response) => {
    const chunks = [];
    response.on('data', (chunk) => chunks.push(chunk));
    response.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      let parsed = null;
      if (raw) {
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = { error: raw };
        }
      }
      if (!response.statusCode || response.statusCode < 200 || response.statusCode >= 400) {
        if (response.statusCode === 304) {
          resolve({ status: 304, data: null, headers: response.headers });
          return;
        }
        const err = new Error(parsed?.error || `Request failed with ${response.statusCode}`);
        err.statusCode = response.statusCode;
        reject(err);
        return;
      }
      resolve({ status: response.statusCode, data: parsed, headers: response.headers });
    });
    response.on('error', reject);
  });
  request.on('error', reject);
  if (payload) {
    request.write(payload);
  }
  request.end();
});

const readCache = () => {
  if (lastSnapshot) return lastSnapshot;
  if (!fs.existsSync(rulesCachePath)) return null;
  try {
    lastSnapshot = JSON.parse(fs.readFileSync(rulesCachePath, 'utf8'));
    return lastSnapshot;
  } catch {
    return null;
  }
};

const writeCache = (snapshot) => {
  lastSnapshot = snapshot;
  try {
    fs.writeFileSync(rulesCachePath, JSON.stringify(snapshot, null, 2));
  } catch (error) {
    logger.warn('Cannot persist rules cache', error);
  }
};

const login = async ({ email, password }) => {
  const { data } = await httpRequest('POST', '/api/auth/login', { body: { email, password } });
  saveDeviceSession({ token: data.token, user: data.user, apiBase });
  return data;
};

const logout = async () => {
  const token = currentToken();
  clearDeviceSession();
  if (!token) return;
  try {
    await httpRequest('POST', '/api/auth/logout', { token });
  } catch {
    /* ignore network errors on logout */
  }
};

const refreshSession = async () => {
  const token = currentToken();
  if (!token) return null;
  try {
    const { data } = await httpRequest('GET', '/api/auth/session', { token });
    saveDeviceSession({ token, user: data.user, apiBase });
    return data.user;
  } catch (error) {
    if (error.statusCode === 401) {
      clearDeviceSession();
    }
    return null;
  }
};

const fetchActiveRules = async () => {
  if (refreshing) return lastSnapshot;
  const token = currentToken();
  if (!token) {
    return readCache();
  }
  refreshing = true;
  try {
    const previous = readCache();
    const { status, data } = await httpRequest('GET', '/api/rules/active', {
      token,
      etag: previous?.etag
    });
    if (status === 304) {
      return previous;
    }
    writeCache(data);
    logger.info('Rule cache updated from SaaS', {
      enabled: data.enabled,
      count: Array.isArray(data.rules) ? data.rules.length : 0
    });
    return data;
  } catch (error) {
    logger.warn('Cannot refresh rules from SaaS', error.message || error);
    return readCache();
  } finally {
    refreshing = false;
  }
};

const getCachedSnapshot = () => readCache();

const startBackgroundRefresh = () => {
  stopBackgroundRefresh();
  fetchActiveRules().catch(() => {});
  refreshTimer = setInterval(() => {
    fetchActiveRules().catch(() => {});
  }, refreshIntervalMs);
  if (typeof refreshTimer.unref === 'function') {
    refreshTimer.unref();
  }
};

const stopBackgroundRefresh = () => {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
};

const bindDiscoveredTrackId = async (ruleId, trackId) => {
  const token = currentToken();
  if (!token || !ruleId || !trackId) return;
  try {
    await httpRequest('PATCH', `/api/replacements/${encodeURIComponent(ruleId)}/bind-track-id`, {
      token,
      body: { trackId }
    });
    logger.info('Bound discovered trackId via SaaS', { ruleId, trackId });
  } catch (error) {
    logger.warn('Cannot persist discovered trackId', error.message || error);
  }
};

const getModEnabled = async () => {
  const token = currentToken();
  if (!token) {
    const cache = readCache();
    return cache ? cache.enabled : false;
  }
  try {
    const { data } = await httpRequest('GET', '/api/settings', { token });
    return !!data.enabled;
  } catch {
    return readCache()?.enabled || false;
  }
};

const setModEnabled = async (enabled) => {
  const token = currentToken();
  if (!token) {
    throw Object.assign(new Error('Not logged in'), { statusCode: 401 });
  }
  const { data } = await httpRequest('POST', '/api/settings', {
    token,
    body: { enabled: !!enabled }
  });
  // Trigger an immediate rule refresh — toggle changes the snapshot.
  fetchActiveRules().catch(() => {});
  return !!data.enabled;
};

module.exports = {
  apiBase,
  login,
  logout,
  refreshSession,
  fetchActiveRules,
  getCachedSnapshot,
  startBackgroundRefresh,
  stopBackgroundRefresh,
  bindDiscoveredTrackId,
  getModEnabled,
  setModEnabled
};
