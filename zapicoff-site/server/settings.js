'use strict';

const { getDb } = require('./db/connection');

const MOD_ENABLED_KEY = 'mod_enabled';

const getSetting = (key, fallback = null) => {
  const db = getDb();
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) {
    return fallback;
  }
  return row.value;
};

const setSetting = (key, value) => {
  const db = getDb();
  db.prepare(`
    INSERT INTO settings (key, value)
    VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, String(value));
};

const getModEnabled = () => {
  const raw = getSetting(MOD_ENABLED_KEY, 'true');
  return raw === 'true';
};

const setModEnabled = (value) => {
  setSetting(MOD_ENABLED_KEY, value ? 'true' : 'false');
  return getModEnabled();
};

module.exports = {
  MOD_ENABLED_KEY,
  getSetting,
  setSetting,
  getModEnabled,
  setModEnabled
};
