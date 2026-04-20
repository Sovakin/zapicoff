'use strict';

const { randomUUID } = require('crypto');

const { getDb } = require('../db/connection');
const { hashPassword, verifyPassword } = require('./scrypt');
const { serializeUser } = require('./serialize');
const { createSession, findSessionByToken, deleteSession } = require('./sessions');
const { normalizeString, normalizeEmail } = require('../util/normalize');
const { createRuleSlug } = require('../util/slug');
const { httpError } = require('../util/http');

const MIN_PASSWORD_LENGTH = 6;

const assertDisplayName = (value) => {
  const trimmed = normalizeString(value);
  if (!trimmed) {
    throw httpError(400, 'Display name is required');
  }
  if (trimmed.length > 80) {
    throw httpError(400, 'Display name is too long');
  }
  return trimmed;
};

const assertEmail = (value) => {
  const trimmed = normalizeEmail(value);
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    throw httpError(400, 'Valid email is required');
  }
  return trimmed;
};

const assertPassword = (value) => {
  const raw = typeof value === 'string' ? value : '';
  if (raw.length < MIN_PASSWORD_LENGTH) {
    throw httpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`);
  }
  return raw;
};

const findUserById = (id) => {
  const db = getDb();
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) || null;
};

const findUserByEmail = (email) => {
  const db = getDb();
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email) || null;
};

const findUserByOwnerSlug = (ownerSlug) => {
  if (!ownerSlug) {
    return null;
  }
  const db = getDb();
  return db.prepare('SELECT * FROM users WHERE owner_slug = ?').get(ownerSlug) || null;
};

const assertUniqueEmail = (email, { exceptUserId } = {}) => {
  const existing = findUserByEmail(email);
  if (existing && existing.id !== exceptUserId) {
    throw httpError(409, 'User with this email already exists');
  }
};

const assertUniqueOwnerSlug = (ownerSlug, { exceptUserId } = {}) => {
  if (!ownerSlug) {
    return;
  }
  const existing = findUserByOwnerSlug(ownerSlug);
  if (existing && existing.id !== exceptUserId) {
    throw httpError(409, 'Artist with this slug already exists');
  }
};

const insertUser = (user) => {
  const db = getDb();
  db.prepare(`
    INSERT INTO users (
      id, role, display_name, email, password_hash,
      artist_name, owner_slug,
      created_at, updated_at, last_login_at, created_by_user_id
    ) VALUES (
      @id, @role, @displayName, @email, @passwordHash,
      @artistName, @ownerSlug,
      @createdAt, @updatedAt, @lastLoginAt, @createdByUserId
    )
  `).run({
    id: user.id,
    role: user.role,
    displayName: user.displayName,
    email: user.email,
    passwordHash: user.passwordHash,
    artistName: user.artistName || null,
    ownerSlug: user.ownerSlug || null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastLoginAt: user.lastLoginAt || null,
    createdByUserId: user.createdByUserId || null
  });
};

const updateLastLoginAt = (userId) => {
  const db = getDb();
  db.prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?')
    .run(new Date().toISOString(), new Date().toISOString(), userId);
};

const getBootstrapStatus = () => {
  const db = getDb();
  const adminsRow = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").get();
  const totalRow = db.prepare('SELECT COUNT(*) AS c FROM users').get();
  const adminsCount = Number(adminsRow?.c || 0);
  return {
    needsAdminSetup: adminsCount === 0,
    adminsCount,
    usersCount: Number(totalRow?.c || 0)
  };
};

const createUser = ({ role, displayName, email, password, artistName, ownerSlug, createdByUserId }) => {
  const trimmedDisplayName = assertDisplayName(displayName || artistName);
  const trimmedEmail = assertEmail(email);
  const trimmedPassword = assertPassword(password);

  const nextRole = ['admin', 'artist', 'user'].includes(role) ? role : 'user';
  let nextArtistName = null;
  let nextOwnerSlug = null;

  if (nextRole === 'artist') {
    const name = normalizeString(artistName || trimmedDisplayName);
    if (!name) {
      throw httpError(400, 'Artist name is required');
    }
    nextArtistName = name;
    nextOwnerSlug = normalizeString(ownerSlug) || createRuleSlug(name);
    if (!nextOwnerSlug) {
      throw httpError(400, 'Owner slug is required');
    }
  } else if (nextRole === 'admin') {
    nextArtistName = normalizeString(artistName) || trimmedDisplayName;
  }

  assertUniqueEmail(trimmedEmail);
  assertUniqueOwnerSlug(nextOwnerSlug);

  const now = new Date().toISOString();
  const record = {
    id: randomUUID(),
    role: nextRole,
    displayName: trimmedDisplayName,
    email: trimmedEmail,
    passwordHash: hashPassword(trimmedPassword),
    artistName: nextArtistName,
    ownerSlug: nextOwnerSlug,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: null,
    createdByUserId: createdByUserId || null
  };

  insertUser(record);
  return record;
};

const login = ({ email, password }) => {
  const trimmedEmail = assertEmail(email);
  const raw = typeof password === 'string' ? password : '';
  const user = findUserByEmail(trimmedEmail);
  if (!user || !verifyPassword(raw, user.password_hash)) {
    throw httpError(401, 'Invalid credentials');
  }

  const session = createSession(user.id, { deviceLabel: 'web' });
  updateLastLoginAt(user.id);
  const freshUser = findUserById(user.id);
  return {
    token: session.token,
    user: serializeUser(freshUser)
  };
};

const bootstrapAdmin = ({ displayName, email, password }) => {
  const status = getBootstrapStatus();
  if (!status.needsAdminSetup) {
    throw httpError(409, 'Admin is already configured');
  }
  createUser({
    role: 'admin',
    displayName,
    email,
    password
  });
  return login({ email, password });
};

const registerUser = ({ displayName, email, password }) => {
  createUser({
    role: 'user',
    displayName,
    email,
    password
  });
  return login({ email, password });
};

const createUserByAdmin = (currentUser, payload) => {
  if (!currentUser || currentUser.role !== 'admin') {
    throw httpError(403, 'Admin access required');
  }
  const user = createUser({
    role: payload.role === 'admin' ? 'admin' : 'artist',
    displayName: payload.displayName || payload.artistName,
    email: payload.email,
    password: payload.password,
    artistName: payload.artistName,
    ownerSlug: payload.ownerSlug,
    createdByUserId: currentUser.id
  });
  return serializeUser(findUserById(user.id));
};

const listUsers = () => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM users ORDER BY created_at ASC').all();
  return rows.map(serializeUser);
};

const logout = (token) => {
  if (!token) {
    return { ok: true };
  }
  deleteSession(token);
  return { ok: true };
};

const getCurrentUser = (token) => {
  if (!token) {
    return null;
  }
  const session = findSessionByToken(token);
  if (!session) {
    return null;
  }
  const row = findUserById(session.user_id);
  return row ? serializeUser(row) : null;
};

const upgradeUserToArtist = (userId, { artistName, ownerSlug }) => {
  const db = getDb();
  const existing = findUserById(userId);
  if (!existing) {
    throw httpError(404, 'User not found');
  }
  if (existing.role !== 'user') {
    throw httpError(409, 'User is not upgradable (wrong role)');
  }

  const nextArtistName = normalizeString(artistName || existing.display_name);
  if (!nextArtistName) {
    throw httpError(400, 'Artist name is required');
  }
  const nextOwnerSlug = normalizeString(ownerSlug) || createRuleSlug(nextArtistName);
  if (!nextOwnerSlug) {
    throw httpError(400, 'Owner slug is required');
  }
  assertUniqueOwnerSlug(nextOwnerSlug, { exceptUserId: userId });

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE users
       SET role = 'artist',
           artist_name = ?,
           owner_slug = ?,
           updated_at = ?
     WHERE id = ?
  `).run(nextArtistName, nextOwnerSlug, now, userId);

  return serializeUser(findUserById(userId));
};

module.exports = {
  findUserById,
  findUserByEmail,
  findUserByOwnerSlug,
  getBootstrapStatus,
  createUser,
  login,
  bootstrapAdmin,
  registerUser,
  createUserByAdmin,
  listUsers,
  logout,
  getCurrentUser,
  upgradeUserToArtist
};
