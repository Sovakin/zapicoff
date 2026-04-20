import { apiRequest } from './http';

/**
 * @typedef {Object} User
 * @property {string} id
 * @property {'user'|'artist'|'admin'} role
 * @property {string} displayName
 * @property {string} email
 * @property {string|null} artistName
 * @property {string|null} ownerSlug
 * @property {string} createdAt
 * @property {string} updatedAt
 * @property {string|null} lastLoginAt
 */

/**
 * @typedef {Object} Replacement
 * @property {string} id
 * @property {string} ownerUserId
 * @property {string} ownerSlug
 * @property {string|null} trackId
 * @property {string} title
 * @property {string} artistName
 * @property {string|null} albumTitle
 * @property {string|null} description
 * @property {string} audioKey
 * @property {string|null} audioCodec
 * @property {number|null} audioSize
 * @property {string|null} coverKey
 * @property {string} previewAudioUrl
 * @property {string|null} previewCoverUrl
 * @property {'trackId'|'metadata'} matchMode
 * @property {string} matchLabel
 */

/**
 * @typedef {Object} ArtistApplication
 * @property {string} id
 * @property {string} userId
 * @property {string} artistName
 * @property {string} ownerSlugPreview
 * @property {string|null} bio
 * @property {string|null} portfolioUrl
 * @property {'pending'|'approved'|'rejected'} status
 * @property {string} createdAt
 * @property {string|null} decidedAt
 * @property {string|null} decisionNote
 * @property {string|null} assignedOwnerSlug
 * @property {string|null} [displayName]
 * @property {string|null} [email]
 */

export const api = {
  bootstrapStatus: () => apiRequest('/api/auth/bootstrap-status'),
  bootstrapAdmin: (body) => apiRequest('/api/auth/bootstrap-admin', { method: 'POST', body }),
  register: (body) => apiRequest('/api/auth/register', { method: 'POST', body }),
  login: (body) => apiRequest('/api/auth/login', { method: 'POST', body }),
  logout: (token) => apiRequest('/api/auth/logout', { method: 'POST', token }),
  session: (token) => apiRequest('/api/auth/session', { token }),

  getSettings: (token) => apiRequest('/api/settings', { token }),
  setSettings: (token, body) => apiRequest('/api/settings', { method: 'POST', token, body }),

  getStats: (token) => apiRequest('/api/stats', { token }),

  // Applications
  submitApplication: (token, body) => apiRequest('/api/artist-applications', { method: 'POST', token, body }),
  getMyApplication: (token) => apiRequest('/api/artist-applications/me', { token }),
  listApplications: (token, status) => apiRequest(
    '/api/admin/artist-applications' + (status ? `?status=${encodeURIComponent(status)}` : ''),
    { token }
  ),
  approveApplication: (token, id, body) => apiRequest(
    `/api/admin/artist-applications/${encodeURIComponent(id)}/approve`,
    { method: 'POST', token, body }
  ),
  rejectApplication: (token, id, body) => apiRequest(
    `/api/admin/artist-applications/${encodeURIComponent(id)}/reject`,
    { method: 'POST', token, body }
  ),

  // Admin users
  listUsers: (token) => apiRequest('/api/admin/users', { token }),
  createUser: (token, body) => apiRequest('/api/admin/users', { method: 'POST', token, body }),

  // Replacements
  listReplacements: (token, ownerSlug) => apiRequest(
    '/api/replacements' + (ownerSlug ? `?ownerSlug=${encodeURIComponent(ownerSlug)}` : ''),
    { token }
  ),
  uploadReplacement: (token, formData) => apiRequest('/api/replacements/upload', {
    method: 'POST',
    token,
    body: formData,
    isForm: true
  }),
  deleteReplacement: (token, id) => apiRequest(
    `/api/replacements/${encodeURIComponent(id)}`,
    { method: 'DELETE', token }
  ),
  bindTrackId: (token, id, body) => apiRequest(
    `/api/replacements/${encodeURIComponent(id)}/bind-track-id`,
    { method: 'PATCH', token, body }
  ),

  // Yandex search
  yandexSearch: (token, query) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query || {})) {
      if (value) params.set(key, value);
    }
    return apiRequest(`/api/yandex/search?${params.toString()}`, { token });
  }
};
