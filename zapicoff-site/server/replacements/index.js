'use strict';

const { randomUUID } = require('crypto');

const { getDb } = require('../db/connection');
const { normalizeString } = require('../util/normalize');
const { httpError } = require('../util/http');
const fsStorage = require('../storage/fs-storage');

const EMPTY = '';

const serializeReplacement = (row) => {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    ownerSlug: row.owner_slug,
    trackId: row.track_id || null,
    title: row.title,
    artistName: row.artist_name,
    albumTitle: row.album_title || null,
    description: row.description || null,
    audioKey: row.audio_object_key,
    audioCodec: row.audio_codec || null,
    audioSize: row.audio_size || null,
    coverKey: row.cover_object_key || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    previewAudioUrl: `/api/media/audio/${row.audio_object_key}`,
    previewCoverUrl: row.cover_object_key ? `/api/media/covers/${row.cover_object_key}` : null,
    matchMode: row.track_id ? 'trackId' : 'metadata',
    matchLabel: row.track_id ? 'Точный матч' : 'По метаданным'
  };
};

const ensureRuleScope = (currentUser) => {
  if (!currentUser) {
    throw httpError(401, 'Authentication required');
  }
  if (currentUser.role === 'admin') {
    return { isAdmin: true };
  }
  if (currentUser.role !== 'artist') {
    throw httpError(403, 'Only artists and admins can manage replacements');
  }
  if (!currentUser.ownerSlug) {
    throw httpError(400, 'Artist has no owner slug — cannot scope replacements');
  }
  return { isAdmin: false, ownerSlug: currentUser.ownerSlug, ownerUserId: currentUser.id };
};

const listForOwner = ({ ownerUserId }) => {
  const db = getDb();
  return db.prepare(`
    SELECT * FROM replacements
    WHERE owner_user_id = ?
    ORDER BY updated_at DESC
  `).all(ownerUserId);
};

const listAll = ({ ownerSlug } = {}) => {
  const db = getDb();
  if (ownerSlug) {
    return db.prepare(`
      SELECT * FROM replacements
      WHERE owner_slug = ?
      ORDER BY updated_at DESC
    `).all(ownerSlug);
  }
  return db.prepare('SELECT * FROM replacements ORDER BY updated_at DESC').all();
};

const listReplacements = (currentUser, { ownerSlug } = {}) => {
  const scope = ensureRuleScope(currentUser);
  if (scope.isAdmin) {
    return listAll({ ownerSlug }).map(serializeReplacement);
  }
  return listForOwner({ ownerUserId: scope.ownerUserId }).map(serializeReplacement);
};

const findReplacementById = (id) => {
  if (!id) {
    return null;
  }
  const db = getDb();
  return db.prepare('SELECT * FROM replacements WHERE id = ?').get(id) || null;
};

const findReplacementByTrackIdForOwner = ({ ownerUserId, trackId }) => {
  if (!ownerUserId || !trackId) {
    return null;
  }
  const db = getDb();
  return db.prepare(`
    SELECT * FROM replacements
    WHERE owner_user_id = ? AND track_id = ?
    LIMIT 1
  `).get(ownerUserId, trackId) || null;
};

const upsertReplacement = (currentUser, { fields, files }) => {
  const scope = ensureRuleScope(currentUser);
  const isAdmin = scope.isAdmin;

  const title = normalizeString(fields.title);
  if (!title) {
    throw httpError(400, 'Title is required');
  }

  const albumTitle = normalizeString(fields.albumTitle);
  const description = normalizeString(fields.description);
  const trackId = normalizeString(fields.trackId);

  // Owner scoping.
  let ownerUserId;
  let ownerSlug;
  let ownerArtistName;

  if (isAdmin) {
    const explicitOwnerSlug = normalizeString(fields.ownerSlug);
    if (!explicitOwnerSlug) {
      throw httpError(400, 'Admin upload requires ownerSlug');
    }
    const db = getDb();
    const owner = db.prepare("SELECT * FROM users WHERE owner_slug = ? AND role = 'artist'")
      .get(explicitOwnerSlug);
    if (!owner) {
      throw httpError(404, 'Artist for the requested ownerSlug was not found');
    }
    ownerUserId = owner.id;
    ownerSlug = owner.owner_slug;
    ownerArtistName = owner.artist_name || owner.display_name;
  } else {
    ownerUserId = scope.ownerUserId;
    ownerSlug = scope.ownerSlug;
    ownerArtistName = currentUser.artistName || currentUser.displayName;
  }

  const artistName = normalizeString(fields.artistName) || ownerArtistName;

  const existing = trackId
    ? findReplacementByTrackIdForOwner({ ownerUserId, trackId })
    : null;

  const audioFile = files.audioFile || files.audio || null;
  if (!existing && !audioFile) {
    throw httpError(400, 'Audio file is required');
  }

  const db = getDb();
  const now = new Date().toISOString();

  // Persist fresh media if provided.
  let audioStored = null;
  if (audioFile) {
    if (!audioFile.buffer || audioFile.buffer.length === 0) {
      throw httpError(400, 'Audio file is empty');
    }
    audioStored = fsStorage.putBuffer('audio', audioFile);
  }
  let coverStored = null;
  const coverFile = files.coverFile || files.cover || null;
  if (coverFile && coverFile.buffer && coverFile.buffer.length > 0) {
    coverStored = fsStorage.putBuffer('cover', coverFile);
  }

  try {
    if (existing) {
      const previousAudio = existing.audio_object_key;
      const previousCover = existing.cover_object_key;

      db.prepare(`
        UPDATE replacements
           SET title = ?,
               artist_name = ?,
               album_title = ?,
               description = ?,
               audio_object_key = COALESCE(?, audio_object_key),
               audio_codec = COALESCE(?, audio_codec),
               audio_size = COALESCE(?, audio_size),
               cover_object_key = COALESCE(?, cover_object_key),
               updated_at = ?
         WHERE id = ?
      `).run(
        title,
        artistName,
        albumTitle || null,
        description || null,
        audioStored ? audioStored.key : null,
        audioStored ? audioStored.codec : null,
        audioStored ? audioStored.size : null,
        coverStored ? coverStored.key : null,
        now,
        existing.id
      );

      if (audioStored && previousAudio && previousAudio !== audioStored.key) {
        fsStorage.remove('audio', previousAudio);
      }
      if (coverStored && previousCover && previousCover !== coverStored.key) {
        fsStorage.remove('cover', previousCover);
      }

      return serializeReplacement(findReplacementById(existing.id));
    }

    const id = randomUUID();
    db.prepare(`
      INSERT INTO replacements (
        id, owner_user_id, owner_slug, track_id,
        title, artist_name, album_title, description,
        audio_object_key, audio_codec, audio_size, cover_object_key,
        created_at, updated_at
      ) VALUES (
        @id, @ownerUserId, @ownerSlug, @trackId,
        @title, @artistName, @albumTitle, @description,
        @audioKey, @audioCodec, @audioSize, @coverKey,
        @createdAt, @updatedAt
      )
    `).run({
      id,
      ownerUserId,
      ownerSlug,
      trackId: trackId || null,
      title,
      artistName,
      albumTitle: albumTitle || null,
      description: description || null,
      audioKey: audioStored.key,
      audioCodec: audioStored.codec,
      audioSize: audioStored.size,
      coverKey: coverStored ? coverStored.key : null,
      createdAt: now,
      updatedAt: now
    });

    return serializeReplacement(findReplacementById(id));
  } catch (error) {
    // Rollback stored files if DB write fails.
    if (audioStored) {
      fsStorage.remove('audio', audioStored.key);
    }
    if (coverStored) {
      fsStorage.remove('cover', coverStored.key);
    }
    throw error;
  }
};

const deleteReplacement = (currentUser, id) => {
  const scope = ensureRuleScope(currentUser);
  const existing = findReplacementById(id);
  if (!existing) {
    throw httpError(404, 'Replacement not found');
  }
  if (!scope.isAdmin && existing.owner_user_id !== scope.ownerUserId) {
    throw httpError(403, 'Cannot delete someone else\'s replacement');
  }

  const db = getDb();
  db.prepare('DELETE FROM replacements WHERE id = ?').run(id);
  if (existing.audio_object_key) {
    fsStorage.remove('audio', existing.audio_object_key);
  }
  if (existing.cover_object_key) {
    fsStorage.remove('cover', existing.cover_object_key);
  }
  return { ok: true, id };
};

const bindTrackId = (currentUser, id, { trackId }) => {
  const scope = ensureRuleScope(currentUser);
  const existing = findReplacementById(id);
  if (!existing) {
    throw httpError(404, 'Replacement not found');
  }
  if (!scope.isAdmin && existing.owner_user_id !== scope.ownerUserId) {
    throw httpError(403, 'Cannot bind track id to someone else\'s replacement');
  }
  const nextTrackId = normalizeString(trackId);
  if (!nextTrackId) {
    throw httpError(400, 'trackId is required');
  }
  const db = getDb();
  const duplicate = db.prepare(`
    SELECT id FROM replacements
    WHERE owner_user_id = ? AND track_id = ? AND id != ?
  `).get(existing.owner_user_id, nextTrackId, id);
  if (duplicate) {
    throw httpError(409, 'Another replacement already targets this trackId');
  }
  const now = new Date().toISOString();
  db.prepare('UPDATE replacements SET track_id = ?, updated_at = ? WHERE id = ?')
    .run(nextTrackId, now, id);
  return serializeReplacement(findReplacementById(id));
};

const getActiveRulesSnapshot = () => {
  const db = getDb();
  const rows = db.prepare(`
    SELECT r.*, u.artist_name AS owner_artist_name
    FROM replacements r
    JOIN users u ON u.id = r.owner_user_id
    ORDER BY r.updated_at DESC
  `).all();
  return rows.map((row) => ({
    id: row.id,
    trackId: row.track_id || null,
    title: row.title,
    artistName: row.artist_name,
    albumTitle: row.album_title || null,
    description: row.description || null,
    audioKey: row.audio_object_key,
    audioCodec: row.audio_codec || null,
    coverKey: row.cover_object_key || null,
    ownerArtistName: row.owner_artist_name || row.artist_name,
    ownerSlug: row.owner_slug,
    updatedAt: row.updated_at
  }));
};

module.exports = {
  listReplacements,
  upsertReplacement,
  deleteReplacement,
  bindTrackId,
  findReplacementById,
  serializeReplacement,
  getActiveRulesSnapshot
};
