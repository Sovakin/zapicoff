'use strict';

// Maps a DB user row to the wire-format object exposed to the client.
// Keeps artist_name / owner_slug nullable so user-role rows don't need placeholder values.

const serializeUser = (row) => {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    role: row.role,
    displayName: row.display_name,
    email: row.email,
    artistName: row.artist_name || null,
    ownerSlug: row.owner_slug || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastLoginAt: row.last_login_at || null,
    createdByUserId: row.created_by_user_id || null
  };
};

module.exports = { serializeUser };
