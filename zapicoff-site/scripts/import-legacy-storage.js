#!/usr/bin/env node
'use strict';

// Idempotent importer for the legacy in-process cabinet storage
// (%APPDATA%/YandexMusic/track-replacement-mod/accounts.json +
// track-replacements.json + uploads/). Run once after cutover.
//
// Usage:
//   node scripts/import-legacy-storage.js
//   LEGACY_DIR=/path/to/track-replacement-mod node scripts/import-legacy-storage.js

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const { runMigrations } = require('../server/db/migrate');
const { getDb } = require('../server/db/connection');
const fsStorage = require('../server/storage/fs-storage');

const resolveLegacyDir = () => {
  if (process.env.LEGACY_DIR) return path.resolve(process.env.LEGACY_DIR);
  const appdata = process.env.APPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Roaming');
  return path.join(appdata, 'YandexMusic', 'track-replacement-mod');
};

const loadJson = (file) => {
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

const importUsers = (db, users, nowIso) => {
  let importedUsers = 0;
  for (const legacy of users || []) {
    if (!legacy || !legacy.email || !legacy.passwordHash) continue;
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(legacy.email);
    if (existing) continue;

    const row = {
      id: legacy.id || randomUUID(),
      role: legacy.role === 'admin' ? 'admin' : 'artist',
      display_name: legacy.displayName || legacy.artistName || legacy.email,
      email: legacy.email,
      password_hash: legacy.passwordHash,
      artist_name: legacy.artistName || legacy.displayName || null,
      owner_slug: legacy.ownerSlug || null,
      created_at: legacy.createdAt || nowIso,
      updated_at: legacy.updatedAt || nowIso,
      last_login_at: legacy.lastLoginAt || null,
      created_by_user_id: legacy.createdByUserId || null
    };

    db.prepare(`
      INSERT INTO users (
        id, role, display_name, email, password_hash,
        artist_name, owner_slug, created_at, updated_at,
        last_login_at, created_by_user_id
      ) VALUES (
        @id, @role, @display_name, @email, @password_hash,
        @artist_name, @owner_slug, @created_at, @updated_at,
        @last_login_at, @created_by_user_id
      )
    `).run(row);

    importedUsers += 1;
  }
  return importedUsers;
};

const copyMedia = (legacyDir, kind, legacyFileName) => {
  if (!legacyFileName) return null;
  const sub = kind === 'audio' ? 'audio' : 'covers';
  const legacyPath = path.join(legacyDir, 'uploads', sub, legacyFileName);
  if (!fs.existsSync(legacyPath)) {
    return null;
  }
  const buffer = fs.readFileSync(legacyPath);
  const stored = fsStorage.putBuffer(kind, {
    buffer,
    contentType: 'application/octet-stream',
    filename: legacyFileName
  });
  return stored;
};

const importReplacements = (db, legacyDir, replacements, usersById, nowIso) => {
  let importedRules = 0;
  for (const legacy of replacements || []) {
    if (!legacy || !legacy.sourceFile) continue;

    // Find matching owner by ownerSlug (populated in the legacy wire format).
    const ownerRow = legacy.ownerSlug
      ? db.prepare('SELECT * FROM users WHERE owner_slug = ?').get(legacy.ownerSlug)
      : null;
    if (!ownerRow) {
      console.warn('[import] Skipping rule without owner', { title: legacy.title, ownerSlug: legacy.ownerSlug });
      continue;
    }

    const audio = copyMedia(legacyDir, 'audio', legacy.sourceFile);
    if (!audio) {
      console.warn('[import] Missing audio file', { title: legacy.title, sourceFile: legacy.sourceFile });
      continue;
    }
    const cover = copyMedia(legacyDir, 'cover', legacy.coverFile);

    const id = legacy.id || randomUUID();
    const existing = db.prepare('SELECT id FROM replacements WHERE id = ?').get(id);
    if (existing) {
      if (audio) fsStorage.remove('audio', audio.key);
      if (cover) fsStorage.remove('cover', cover.key);
      continue;
    }

    db.prepare(`
      INSERT INTO replacements (
        id, owner_user_id, owner_slug, track_id,
        title, artist_name, album_title, description,
        audio_object_key, audio_codec, audio_size, cover_object_key,
        created_at, updated_at
      ) VALUES (
        @id, @owner_user_id, @owner_slug, @track_id,
        @title, @artist_name, @album_title, @description,
        @audio_object_key, @audio_codec, @audio_size, @cover_object_key,
        @created_at, @updated_at
      )
    `).run({
      id,
      owner_user_id: ownerRow.id,
      owner_slug: ownerRow.owner_slug,
      track_id: legacy.trackId || null,
      title: legacy.title || 'Imported track',
      artist_name: legacy.artistName || ownerRow.artist_name || ownerRow.display_name,
      album_title: legacy.albumTitle || null,
      description: legacy.description || null,
      audio_object_key: audio.key,
      audio_codec: audio.codec || legacy.codec || null,
      audio_size: audio.size,
      cover_object_key: cover ? cover.key : null,
      created_at: legacy.createdAt || nowIso,
      updated_at: legacy.updatedAt || nowIso
    });

    importedRules += 1;
  }
  return importedRules;
};

const main = () => {
  const legacyDir = resolveLegacyDir();
  console.log('[import] legacy dir:', legacyDir);
  if (!fs.existsSync(legacyDir)) {
    console.log('[import] nothing to import (legacy dir does not exist)');
    return;
  }

  runMigrations({ logger: console });
  const db = getDb();
  const nowIso = new Date().toISOString();

  const legacyAccounts = loadJson(path.join(legacyDir, 'accounts.json')) || {};
  const legacyReplacements = loadJson(path.join(legacyDir, 'track-replacements.json')) || {};

  const importedUsers = importUsers(db, legacyAccounts.users || [], nowIso);
  const usersById = new Map(
    db.prepare('SELECT id, owner_slug FROM users').all().map((row) => [row.id, row])
  );
  const importedRules = importReplacements(
    db,
    legacyDir,
    legacyReplacements.replacements || [],
    usersById,
    nowIso
  );

  console.log('[import] done', { importedUsers, importedRules });
};

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error('[import] failed', error);
    process.exit(1);
  }
}

module.exports = { main };
