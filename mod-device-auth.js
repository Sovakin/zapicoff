'use strict';

// Stores the device-level session token: the token, user profile snapshot,
// and the api base it was obtained from. Mod runtime reads this on startup
// and attaches the token as Bearer on every HTTP call to the SaaS.

const fs = require('node:fs');

const { deviceStorePath, apiBase } = require('./mod-runtime-config');

let cached = null;

const writeAtomic = (filePath, data) => {
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, filePath);
};

const loadDeviceSession = () => {
  if (cached) {
    return cached;
  }
  if (!fs.existsSync(deviceStorePath)) {
    return null;
  }
  try {
    const raw = fs.readFileSync(deviceStorePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.token) {
      return null;
    }
    cached = parsed;
    return parsed;
  } catch {
    return null;
  }
};

const saveDeviceSession = (session) => {
  cached = session;
  const payload = {
    token: session.token,
    user: session.user || null,
    apiBase: session.apiBase || apiBase,
    savedAt: new Date().toISOString()
  };
  writeAtomic(deviceStorePath, JSON.stringify(payload, null, 2));
};

const clearDeviceSession = () => {
  cached = null;
  if (fs.existsSync(deviceStorePath)) {
    try {
      fs.unlinkSync(deviceStorePath);
    } catch {
      /* ignore */
    }
  }
};

const currentUser = () => {
  const session = loadDeviceSession();
  return session ? session.user : null;
};

const currentToken = () => {
  const session = loadDeviceSession();
  return session ? session.token : '';
};

module.exports = {
  loadDeviceSession,
  saveDeviceSession,
  clearDeviceSession,
  currentUser,
  currentToken
};
