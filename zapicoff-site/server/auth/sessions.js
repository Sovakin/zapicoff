'use strict';

const { randomUUID } = require('crypto');

const { getDb } = require('../db/connection');
const { sessionTtlMs } = require('../config');

const cleanupExpiredSessions = () => {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
};

const createSession = (userId, { deviceLabel = 'web' } = {}) => {
  cleanupExpiredSessions();
  const db = getDb();
  const token = randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + sessionTtlMs);
  db.prepare(`
    INSERT INTO sessions (token, user_id, created_at, expires_at, device_label)
    VALUES (?, ?, ?, ?, ?)
  `).run(token, userId, now.toISOString(), expiresAt.toISOString(), deviceLabel || null);
  return { token, userId, createdAt: now.toISOString(), expiresAt: expiresAt.toISOString() };
};

const findSessionByToken = (token) => {
  if (!token) {
    return null;
  }
  cleanupExpiredSessions();
  const db = getDb();
  return db.prepare('SELECT * FROM sessions WHERE token = ?').get(token) || null;
};

const deleteSession = (token) => {
  if (!token) {
    return;
  }
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
};

const deleteSessionsForUser = (userId) => {
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
};

module.exports = {
  createSession,
  findSessionByToken,
  deleteSession,
  deleteSessionsForUser
};
