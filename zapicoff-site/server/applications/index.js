'use strict';

const { randomUUID } = require('crypto');

const { getDb } = require('../db/connection');
const { normalizeString } = require('../util/normalize');
const { createRuleSlug } = require('../util/slug');
const { httpError } = require('../util/http');
const { findUserById, upgradeUserToArtist } = require('../auth/users');

const MAX_BIO_LENGTH = 500;
const MAX_PORTFOLIO_LENGTH = 500;

const serializeApplication = (row, { includeApplicant = false } = {}) => {
  if (!row) {
    return null;
  }
  const base = {
    id: row.id,
    userId: row.user_id,
    artistName: row.artist_name,
    ownerSlugPreview: row.owner_slug_preview,
    bio: row.bio || null,
    portfolioUrl: row.portfolio_url || null,
    status: row.status,
    createdAt: row.created_at,
    decidedAt: row.decided_at || null,
    decisionNote: row.decision_note || null,
    assignedOwnerSlug: row.assigned_owner_slug || null
  };
  if (includeApplicant) {
    base.displayName = row.display_name || null;
    base.email = row.email || null;
    base.decidedByUserId = row.decided_by_user_id || null;
  }
  return base;
};

const assertPortfolioUrl = (value) => {
  const trimmed = normalizeString(value);
  if (!trimmed) {
    return '';
  }
  if (trimmed.length > MAX_PORTFOLIO_LENGTH) {
    throw httpError(400, 'Portfolio URL is too long');
  }
  try {
    const parsed = new URL(trimmed);
    if (!/^https?:$/.test(parsed.protocol)) {
      throw httpError(400, 'Portfolio URL must use http or https');
    }
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }
    throw httpError(400, 'Portfolio URL is invalid');
  }
  return trimmed;
};

const getLatestApplicationForUser = (userId) => {
  const db = getDb();
  return db.prepare(`
    SELECT * FROM artist_applications
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 1
  `).get(userId) || null;
};

const submitArtistApplication = (currentUser, payload) => {
  if (!currentUser || currentUser.role !== 'user') {
    throw httpError(403, 'Only regular users can submit applications');
  }

  const artistName = normalizeString(payload.artistName);
  if (!artistName) {
    throw httpError(400, 'Artist name is required');
  }
  if (artistName.length > 80) {
    throw httpError(400, 'Artist name is too long');
  }

  const bio = normalizeString(payload.bio);
  if (bio.length > MAX_BIO_LENGTH) {
    throw httpError(400, `Bio must be at most ${MAX_BIO_LENGTH} characters`);
  }

  const portfolioUrl = assertPortfolioUrl(payload.portfolioUrl);
  const ownerSlugPreview = createRuleSlug(artistName);
  if (!ownerSlugPreview) {
    throw httpError(400, 'Artist name cannot be converted to a slug');
  }

  const latest = getLatestApplicationForUser(currentUser.id);
  if (latest && (latest.status === 'pending' || latest.status === 'approved')) {
    throw httpError(409, latest.status === 'approved'
      ? 'Application has already been approved'
      : 'There is already a pending application for this user');
  }

  const db = getDb();
  const now = new Date().toISOString();
  const id = randomUUID();
  db.prepare(`
    INSERT INTO artist_applications (
      id, user_id, artist_name, owner_slug_preview, bio, portfolio_url,
      status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(id, currentUser.id, artistName, ownerSlugPreview, bio || null, portfolioUrl || null, now);

  return serializeApplication(db.prepare('SELECT * FROM artist_applications WHERE id = ?').get(id));
};

const getMyArtistApplication = (currentUser) => {
  if (!currentUser) {
    return null;
  }
  return serializeApplication(getLatestApplicationForUser(currentUser.id));
};

const listArtistApplications = ({ status } = {}) => {
  const db = getDb();
  const clauses = [];
  const params = [];
  if (status) {
    clauses.push('a.status = ?');
    params.push(status);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db.prepare(`
    SELECT a.*, u.display_name, u.email
    FROM artist_applications a
    JOIN users u ON u.id = a.user_id
    ${where}
    ORDER BY a.created_at DESC
  `).all(...params);
  return rows.map((row) => serializeApplication(row, { includeApplicant: true }));
};

const findApplicationById = (id) => {
  const db = getDb();
  return db.prepare('SELECT * FROM artist_applications WHERE id = ?').get(id) || null;
};

const decideArtistApplication = (adminUser, applicationId, { decision, note, ownerSlug }) => {
  if (!adminUser || adminUser.role !== 'admin') {
    throw httpError(403, 'Admin access required');
  }
  if (decision !== 'approved' && decision !== 'rejected') {
    throw httpError(400, 'Invalid decision');
  }
  const application = findApplicationById(applicationId);
  if (!application) {
    throw httpError(404, 'Application not found');
  }
  if (application.status !== 'pending') {
    throw httpError(409, `Application is already ${application.status}`);
  }

  const db = getDb();
  const now = new Date().toISOString();
  let upgradedUser = null;
  let assignedOwnerSlug = null;

  db.exec('BEGIN');
  try {
    if (decision === 'approved') {
      const chosenSlug = normalizeString(ownerSlug) || application.owner_slug_preview;
      upgradedUser = upgradeUserToArtist(application.user_id, {
        artistName: application.artist_name,
        ownerSlug: chosenSlug
      });
      assignedOwnerSlug = chosenSlug;
    }
    db.prepare(`
      UPDATE artist_applications
         SET status = ?,
             decided_at = ?,
             decided_by_user_id = ?,
             decision_note = ?,
             assigned_owner_slug = ?
       WHERE id = ?
    `).run(
      decision,
      now,
      adminUser.id,
      normalizeString(note) || null,
      assignedOwnerSlug,
      applicationId
    );
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  const updated = findApplicationById(applicationId);
  return {
    item: serializeApplication(updated, { includeApplicant: true }),
    user: upgradedUser || (application.user_id ? findUserAndSerialize(application.user_id) : null)
  };
};

const findUserAndSerialize = (userId) => {
  const row = findUserById(userId);
  if (!row) {
    return null;
  }
  const { serializeUser } = require('../auth/serialize');
  return serializeUser(row);
};

module.exports = {
  submitArtistApplication,
  getMyArtistApplication,
  listArtistApplications,
  decideArtistApplication,
  serializeApplication
};
