'use strict';

// Mod runtime that intercepts Yandex Music's get-file-info responses and
// rewrites them so the player streams audio provided by the ZapicOFF SaaS.
// Source of rules = local snapshot fetched from the remote API by
// mod-site-client. Audio is served through the mod's `music-mod://local-media/`
// protocol handler, which in turn reads from the local media cache
// populated on demand by mod-media-cache.

const electron = require('electron');
const { Readable } = require('node:stream');
const electronLog = require('electron-log');

const {
  LOCAL_MEDIA_HOST,
  MOD_SCHEME,
  REPLACE_API_HOST
} = require('./mod-runtime-config');
const siteClient = require('./mod-site-client');
const mediaCache = require('./mod-media-cache');
const { currentToken } = require('./mod-device-auth');
const { openMediaStream } = require('./mod-media');

const logger = electronLog.scope('TrackReplacementMod');

const MOD_BYPASS_QUERY = '__music_mod_bypass';
const REQUEST_URL_FILTER = { urls: ['*://*/*'] };
const HEADER_BLACKLIST = new Set(['host', 'content-length']);

let schemeRegistered = false;
const installedSessions = new WeakSet();
const discoveredTrackBindings = new Map();

const createRuleSlug = (value) => String(value ?? '')
  .trim()
  .toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, '-')
  .replace(/^-+|-+$/g, '');

const normalizeMatchValue = (value) => createRuleSlug(String(value ?? ''));

const getReplacementState = () => {
  const snapshot = siteClient.getCachedSnapshot();
  if (!snapshot || !snapshot.enabled || !Array.isArray(snapshot.rules)) {
    return {
      replacements: [],
      replacementById: new Map(),
      directByTrackId: new Map()
    };
  }

  const replacements = snapshot.rules;
  const replacementById = new Map(replacements.map((item) => [item.id, item]));
  const directByTrackId = new Map();

  replacements.forEach((item) => {
    if (item.trackId) {
      directByTrackId.set(String(item.trackId), item);
    }
  });

  Array.from(discoveredTrackBindings.entries()).forEach(([trackId, ruleId]) => {
    const replacement = replacementById.get(ruleId);
    if (!replacement) {
      discoveredTrackBindings.delete(trackId);
      return;
    }
    if (!directByTrackId.has(trackId)) {
      directByTrackId.set(trackId, replacement);
    }
  });

  return {
    replacements,
    replacementById,
    directByTrackId
  };
};

const parseTrackIds = (value) => String(value ?? '')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const isGetFileInfoPath = (pathname) => (
  pathname.endsWith('/get-file-info')
  || pathname.endsWith('/get-file-info/batch')
  || pathname === 'get-file-info'
  || pathname === 'get-file-info/batch'
);

const isHandlerPath = (pathname) => pathname.includes('/handlers/');

const getTrackIdsFromUrl = (requestUrl) => {
  const directTrackId = requestUrl.searchParams.get('trackId');
  if (directTrackId) return [directTrackId];
  const trackParam = requestUrl.searchParams.get('track');
  if (trackParam) return [trackParam];
  return parseTrackIds(requestUrl.searchParams.get('trackIds'));
};

const shouldRedirectRequest = (details) => {
  if (details.method !== 'GET') return false;
  const state = getReplacementState();
  if (state.replacements.length === 0) return false;

  const requestUrl = new URL(details.url);
  if (requestUrl.protocol === `${MOD_SCHEME}:`) return false;
  if (requestUrl.searchParams.get(MOD_BYPASS_QUERY) === '1') return false;

  return isGetFileInfoPath(requestUrl.pathname) || isHandlerPath(requestUrl.pathname);
};

const createRedirectUrl = (originalUrl) => {
  const url = new URL(`${MOD_SCHEME}://${REPLACE_API_HOST}`);
  url.searchParams.set('target', originalUrl);
  return url.toString();
};

const cloneHeadersForForwarding = (headers) => {
  const result = new Headers();
  for (const [key, value] of headers.entries()) {
    if (!HEADER_BLACKLIST.has(key.toLowerCase())) {
      result.set(key, value);
    }
  }
  return result;
};

const fetchOriginalResponse = async (currentSession, targetUrl, headers) => {
  const url = new URL(targetUrl);
  url.searchParams.set(MOD_BYPASS_QUERY, '1');
  const requestOptions = {
    method: 'GET',
    headers: cloneHeadersForForwarding(headers)
  };
  if (typeof currentSession.fetch === 'function') {
    return currentSession.fetch(url.toString(), requestOptions);
  }
  return electron.net.fetch(url.toString(), requestOptions);
};

const primeMediaCache = (replacement) => {
  const token = currentToken();
  if (!token || !replacement?.audioKey) return;
  mediaCache.ensureLocal('audio', replacement.audioKey, token).catch((error) => {
    logger.warn('Cannot prefetch replacement audio', {
      ruleId: replacement.id,
      audioKey: replacement.audioKey,
      error: error?.message || String(error)
    });
  });
  if (replacement.coverKey) {
    mediaCache.ensureLocal('covers', replacement.coverKey, token).catch(() => {});
  }
};

const patchDownloadInfo = (downloadInfo, replacement) => {
  const localUrl = mediaCache.resolveLocalMediaUrl('audio', replacement.audioKey);
  if (!localUrl) {
    return downloadInfo;
  }
  const patched = {
    ...downloadInfo,
    urls: [localUrl],
    transport: 'raw'
  };
  if (replacement.audioCodec) {
    patched.codec = replacement.audioCodec;
  }
  delete patched.key;
  return patched;
};

const looksLikeTrackNode = (node) => {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return false;
  return Boolean(
    node.trackId
    || node.realId
    || node.downloadInfo
    || node.durationMs
    || node.artists
    || node.albums
    || node.coverUri
    || node.ogImage
    || node.available
  );
};

const getTrackIdCandidates = (node) => [node.trackId, node.realId, node.id]
  .map((value) => String(value ?? '').trim())
  .filter(Boolean);

const splitArtistAliases = (value) => String(value ?? '')
  .split(/\s*(?:,|&| x | feat\. | ft\. | featuring )\s*/i)
  .map((item) => item.trim())
  .filter(Boolean);

const getTrackArtistNames = (node) => {
  const names = new Set();
  if (Array.isArray(node.artists)) {
    node.artists.forEach((artist) => {
      if (typeof artist === 'string') {
        splitArtistAliases(artist).forEach((name) => names.add(name));
        return;
      }
      if (artist && typeof artist === 'object' && artist.name) {
        splitArtistAliases(artist.name).forEach((name) => names.add(name));
      }
    });
  }
  [node.major?.name, node.artist?.name, node.artistName].forEach((value) => {
    splitArtistAliases(value).forEach((name) => names.add(name));
  });
  return Array.from(names);
};

const getPrimaryArtistName = (node) => {
  if (Array.isArray(node.artists) && node.artists.length > 0) {
    const first = node.artists.find((item) => item && typeof item === 'object' && item.name) ?? node.artists[0];
    if (typeof first === 'string') return first.trim();
    if (first && typeof first === 'object') return String(first.name ?? '').trim();
  }
  if (node.major && typeof node.major === 'object') return String(node.major.name ?? '').trim();
  if (node.artist && typeof node.artist === 'object') return String(node.artist.name ?? '').trim();
  return String(node.artistName ?? '').trim();
};

const getReplacementArtistCandidates = (replacement) => {
  const names = new Set();
  [replacement.artistName, replacement.ownerArtistName].forEach((value) => {
    splitArtistAliases(value).forEach((name) => names.add(name));
  });
  return Array.from(names);
};

const getPrimaryAlbumTitle = (node) => {
  if (Array.isArray(node.albums) && node.albums.length > 0) {
    return String(node.albums[0]?.title ?? '').trim();
  }
  if (node.album && typeof node.album === 'object') return String(node.album.title ?? '').trim();
  return String(node.albumTitle ?? '').trim();
};

const createArtistNode = (replacement, bindingId) => ({
  id: `mod-artist-${bindingId}`,
  name: replacement.artistName,
  various: false,
  composer: false
});

const createAlbumNode = (replacement, bindingId, existingAlbum) => ({
  ...(existingAlbum && typeof existingAlbum === 'object' ? existingAlbum : {}),
  id: existingAlbum?.id ?? `mod-album-${bindingId}`,
  title: replacement.albumTitle ?? existingAlbum?.title ?? `Mod track ${bindingId}`,
  trackCount: existingAlbum?.trackCount ?? 1
});

const patchTrackNode = (node, replacement, bindingId) => {
  let changed = false;

  if (node.downloadInfo) {
    node.downloadInfo = patchDownloadInfo(node.downloadInfo, replacement);
    changed = true;
  }

  if (replacement.title && node.title !== replacement.title) {
    node.title = replacement.title;
    changed = true;
  }
  if (typeof replacement.description === 'string' && node.description !== replacement.description) {
    node.description = replacement.description;
    changed = true;
  }

  if (replacement.artistName) {
    const nextArtists = [createArtistNode(replacement, bindingId)];
    if (
      !Array.isArray(node.artists)
      || node.artists.length !== 1
      || node.artists[0]?.name !== replacement.artistName
    ) {
      node.artists = nextArtists;
      changed = true;
    }
  }

  if (replacement.albumTitle) {
    const existingAlbum = Array.isArray(node.albums) && node.albums.length > 0 ? node.albums[0] : node.album;
    const nextAlbum = createAlbumNode(replacement, bindingId, existingAlbum);
    node.albums = [nextAlbum];
    node.album = nextAlbum;
    changed = true;
  }

  return changed;
};

const bindDiscoveredTrackId = (trackId, replacement) => {
  if (!trackId || !replacement?.id) return;
  const previous = discoveredTrackBindings.get(trackId);
  if (previous === replacement.id) return;

  discoveredTrackBindings.set(trackId, replacement.id);
  siteClient.bindDiscoveredTrackId(replacement.id, trackId).catch(() => {});
};

const matchesMetadataRule = (replacement, node) => {
  if (!replacement.title || !replacement.artistName) return false;

  const titleMatches = normalizeMatchValue(node.title) === normalizeMatchValue(replacement.title);
  if (!titleMatches) return false;

  const replacementArtists = getReplacementArtistCandidates(replacement)
    .map(normalizeMatchValue)
    .filter(Boolean);
  const nodeArtists = getTrackArtistNames(node)
    .map(normalizeMatchValue)
    .filter(Boolean);

  if (!replacementArtists.length || !nodeArtists.length) {
    const nodeArtist = getPrimaryArtistName(node);
    if (!nodeArtist || normalizeMatchValue(nodeArtist) !== normalizeMatchValue(replacement.artistName)) {
      return false;
    }
  } else if (!replacementArtists.some((artist) => nodeArtists.includes(artist))) {
    return false;
  }

  if (replacement.albumTitle) {
    const nodeAlbum = getPrimaryAlbumTitle(node);
    if (nodeAlbum && normalizeMatchValue(nodeAlbum) !== normalizeMatchValue(replacement.albumTitle)) {
      return false;
    }
  }
  return true;
};

const findReplacementForTrackNode = (node, state) => {
  const trackIds = getTrackIdCandidates(node);
  for (const trackId of trackIds) {
    const replacement = state.directByTrackId.get(trackId);
    if (replacement) {
      return { bindingId: trackId, replacement, source: 'trackId' };
    }
  }

  for (const replacement of state.replacements) {
    if (!matchesMetadataRule(replacement, node)) continue;
    const discoveredTrackId = trackIds[0];
    if (discoveredTrackId) {
      bindDiscoveredTrackId(discoveredTrackId, replacement);
    }
    return {
      bindingId: discoveredTrackId || replacement.trackId || replacement.id,
      replacement,
      source: 'metadata'
    };
  }

  return null;
};

const patchPayloadRecursively = (payload, state, trackIds) => {
  let changed = false;
  const touchedReplacements = new Set();
  const singleTrackId = trackIds.length === 1 ? trackIds[0] : null;

  if (singleTrackId && payload && typeof payload === 'object' && payload.downloadInfo) {
    const directReplacement = state.directByTrackId.get(singleTrackId);
    if (directReplacement && patchTrackNode(payload, directReplacement, singleTrackId)) {
      changed = true;
      touchedReplacements.add(directReplacement);
    }
  }

  const visit = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (looksLikeTrackNode(node)) {
      const match = findReplacementForTrackNode(node, state);
      if (match && patchTrackNode(node, match.replacement, match.bindingId)) {
        changed = true;
        touchedReplacements.add(match.replacement);
      }
    }
    Object.keys(node).forEach((key) => {
      const value = node[key];
      if (value && typeof value === 'object') {
        visit(value);
      }
    });
  };

  visit(payload);
  return { changed, payload, touchedReplacements };
};

const createJsonResponse = (payload, originalResponse) => {
  const headers = new Headers(originalResponse.headers);
  headers.delete('content-encoding');
  headers.delete('content-length');
  headers.delete('transfer-encoding');
  headers.set('content-type', 'application/json; charset=utf-8');
  headers.set('cache-control', 'no-store');
  return new Response(JSON.stringify(payload), {
    status: originalResponse.status,
    statusText: originalResponse.statusText,
    headers
  });
};

const handleApiProxyRequest = async (request, currentSession) => {
  const modUrl = new URL(request.url);
  const targetUrl = modUrl.searchParams.get('target');
  if (!targetUrl) {
    return new Response('Missing target URL', { status: 400 });
  }

  const originalResponse = await fetchOriginalResponse(currentSession, targetUrl, request.headers);
  const state = getReplacementState();
  if (!originalResponse.ok || state.replacements.length === 0) {
    return originalResponse;
  }

  const contentType = originalResponse.headers.get('content-type') ?? '';
  if (!contentType.includes('json')) {
    return originalResponse;
  }

  let payload;
  try {
    payload = await originalResponse.clone().json();
  } catch {
    return originalResponse;
  }

  const target = new URL(targetUrl);
  const trackIds = getTrackIdsFromUrl(target);
  const patched = patchPayloadRecursively(payload, state, trackIds);
  if (!patched.changed) {
    return originalResponse;
  }

  // Prefetch the local cache for every replacement that will be served.
  patched.touchedReplacements.forEach(primeMediaCache);

  logger.info('Track payload replaced', {
    path: target.pathname,
    trackIds,
    matches: patched.touchedReplacements.size
  });
  return createJsonResponse(patched.payload, originalResponse);
};

const createMediaResponse = async (filePath, rangeHeader) => {
  const media = await openMediaStream(filePath, rangeHeader);
  const headers = new Headers();
  Object.entries(media.headers).forEach(([key, value]) => {
    if (value !== undefined) headers.set(key, value);
  });
  if (!media.stream) {
    return new Response(null, { status: media.status, headers });
  }
  return new Response(Readable.toWeb(media.stream), { status: media.status, headers });
};

const handleLocalMediaRequest = async (request) => {
  const requestUrl = new URL(request.url);
  const parts = requestUrl.pathname.split('/').filter(Boolean);
  if (parts.length !== 2) {
    return new Response('Not found', { status: 404 });
  }
  const kind = parts[0];
  const fileName = decodeURIComponent(parts[1]);
  const filePath = mediaCache.resolveLocalMediaPath(kind, fileName);
  if (!filePath) {
    return new Response('Not found', { status: 404 });
  }
  return createMediaResponse(filePath, request.headers.get('range'));
};

const handleProtocolRequest = async (request, currentSession) => {
  const requestUrl = new URL(request.url);

  if (requestUrl.hostname === REPLACE_API_HOST) {
    try {
      return await handleApiProxyRequest(request, currentSession);
    } catch (error) {
      logger.error('Cannot handle track replacement request', error);
      return new Response('Track replacement failed', { status: 500 });
    }
  }

  if (requestUrl.hostname === LOCAL_MEDIA_HOST) {
    try {
      return await handleLocalMediaRequest(request);
    } catch (error) {
      logger.error('Cannot serve local media', error);
      return new Response('Local media failed', { status: 500 });
    }
  }

  return new Response('Not found', { status: 404 });
};

const install = (window) => {
  const currentSession = window.webContents.session;
  if (installedSessions.has(currentSession)) {
    return;
  }
  if (typeof currentSession.protocol.handle !== 'function') {
    logger.warn('protocol.handle is unavailable, track replacement mod is disabled');
    return;
  }

  installedSessions.add(currentSession);
  currentSession.protocol.handle(MOD_SCHEME, (request) => handleProtocolRequest(request, currentSession));
  currentSession.webRequest.onBeforeRequest(REQUEST_URL_FILTER, (details, callback) => {
    try {
      if (!shouldRedirectRequest(details)) {
        callback({});
        return;
      }
      callback({ redirectURL: createRedirectUrl(details.url) });
    } catch (error) {
      logger.error('Cannot redirect track request', error);
      callback({});
    }
  });

  // Start polling the SaaS for rule updates as soon as the first window
  // appears. If the device is not yet logged in the poller idles and
  // returns whatever snapshot is already cached on disk.
  siteClient.startBackgroundRefresh();
  siteClient.refreshSession().catch(() => {});
};

const registerScheme = () => {
  if (schemeRegistered || electron.app.isReady()) {
    return;
  }
  electron.protocol.registerSchemesAsPrivileged([
    {
      scheme: MOD_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true
      }
    }
  ]);
  schemeRegistered = true;
};

module.exports = {
  install,
  registerScheme
};
