'use strict';

// Ported from d:\projects\ZapicOFF\mod-server.js — track resolution against the
// Яндекс Music public search API. The original shipped a 3-layer fetch fallback
// (node https → electron.net → spawned child node), but on a Linux server we only
// need the https layer. child_process fallback retained for the rare Windows TLS
// quirk that happens during dev on a corporate network.

const https = require('node:https');
const path = require('node:path');
const { promisify } = require('node:util');
const { execFile } = require('node:child_process');

const { normalizeString } = require('../util/normalize');
const { createRuleSlug } = require('../util/slug');

const YANDEX_SEARCH_ENDPOINT = 'https://api.music.yandex.net/search';
const execFileAsync = promisify(execFile);

const LOOKALIKE_LATIN_TO_CYRILLIC = {
  A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', K: 'К',
  M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х', Y: 'У',
  a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у'
};
const LOOKALIKE_CYRILLIC_TO_LATIN = {
  А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', К: 'K',
  М: 'M', О: 'O', Р: 'P', Т: 'T', Х: 'X', У: 'Y',
  а: 'a', с: 'c', е: 'e', о: 'o', р: 'p', х: 'x', у: 'y'
};

const AUDIO_CODECS_BY_EXTENSION = {
  '.aac': 'aac', '.flac': 'flac', '.m4a': 'aac-mp4', '.mp3': 'mp3'
};

const normalizeComparableValue = (value) => createRuleSlug(normalizeString(value));

const splitArtistAliases = (value) => {
  const normalized = normalizeString(value);
  if (!normalized) {
    return [];
  }
  return normalized
    .split(/\s*(?:,|&| x | feat\. | ft\. | featuring )\s*/i)
    .map((item) => normalizeString(item))
    .filter(Boolean);
};

const collectArtistCandidates = ({ artistName, ownerArtistName }) => {
  const candidates = new Set();
  [artistName, ownerArtistName].forEach((value) => {
    splitArtistAliases(value).forEach((item) => candidates.add(item));
  });
  return Array.from(candidates);
};

const swapLookalikeCharacters = (value, mapping) => Array.from(normalizeString(value))
  .map((char) => mapping[char] || char)
  .join('');

const createSearchTextVariants = (value) => {
  const normalized = normalizeString(value);
  if (!normalized) {
    return [];
  }
  const variants = new Set([normalized]);
  [LOOKALIKE_LATIN_TO_CYRILLIC, LOOKALIKE_CYRILLIC_TO_LATIN].forEach((mapping) => {
    const swapped = swapLookalikeCharacters(normalized, mapping);
    if (swapped) {
      variants.add(swapped);
    }
  });
  return Array.from(variants).filter(Boolean);
};

const getTrackArtistNames = (track) => {
  if (!Array.isArray(track?.artists)) {
    return [];
  }
  return track.artists.map((artist) => normalizeString(artist?.name)).filter(Boolean);
};

const getTrackAlbumTitle = (track) => {
  if (Array.isArray(track?.albums) && track.albums.length > 0) {
    return normalizeString(track.albums[0]?.title);
  }
  if (track?.album && typeof track.album === 'object') {
    return normalizeString(track.album.title);
  }
  return '';
};

const fetchJson = (url) => new Promise((resolve, reject) => {
  const request = https.get(String(url), { headers: { accept: 'application/json' } }, (response) => {
    const chunks = [];
    response.on('data', (chunk) => chunks.push(chunk));
    response.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      if (response.statusCode < 200 || response.statusCode >= 300) {
        reject(new Error(`Unexpected status ${response.statusCode}`));
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });
  });
  request.on('error', reject);
  request.end();
});

const fetchJsonViaNodeProcess = async (url) => {
  const workerSource = [
    "const https = require('node:https');",
    'const targetUrl = process.argv[1] || process.argv[2];',
    "if (!targetUrl) { process.stderr.write('Missing URL'); process.exit(1); }",
    "https.get(targetUrl, { headers: { accept: 'application/json' } }, (response) => {",
    '  const chunks = [];',
    "  response.on('data', (chunk) => chunks.push(chunk));",
    "  response.on('end', () => {",
    "    const body = Buffer.concat(chunks).toString('utf8');",
    '    if (response.statusCode < 200 || response.statusCode >= 300) {',
    '      process.stderr.write(`Unexpected status ${response.statusCode}`);',
    '      process.exit(1);',
    '      return;',
    '    }',
    '    process.stdout.write(body);',
    '  });',
    "}).on('error', (error) => {",
    "  process.stderr.write(error && error.message ? error.message : String(error));",
    '  process.exit(1);',
    '});'
  ].join('\n');
  const result = await execFileAsync('node', ['-e', workerSource, String(url)], {
    windowsHide: true,
    timeout: 8000,
    maxBuffer: 1024 * 1024
  });
  return JSON.parse(result.stdout);
};

const getSearchResultsFromPayload = (payload) => {
  const results = payload?.result?.tracks?.results;
  return Array.isArray(results) ? results : [];
};

const fetchTrackSearchResults = async (searchUrl, logger) => {
  const payloads = [];
  try {
    payloads.push(await fetchJson(searchUrl));
  } catch (error) {
    if (logger && logger.warn) {
      logger.warn('[zapicoff-site] https search failed', {
        query: searchUrl.searchParams.get('text'),
        error: error?.message ?? String(error)
      });
    }
  }
  const primary = payloads.flatMap(getSearchResultsFromPayload);
  if (primary.length > 0) {
    return primary;
  }
  try {
    payloads.push(await fetchJsonViaNodeProcess(searchUrl));
  } catch (error) {
    if (logger && logger.warn) {
      logger.warn('[zapicoff-site] child-process search failed', {
        query: searchUrl.searchParams.get('text'),
        error: error?.message ?? String(error)
      });
    }
  }
  return payloads.flatMap(getSearchResultsFromPayload);
};

const scoreTrackCandidate = (track, { title, albumTitle, artistCandidates, ownerArtistName }) => {
  const normalizedTitle = normalizeComparableValue(title);
  const normalizedAlbumTitle = normalizeComparableValue(albumTitle);
  const normalizedOwnerArtistName = normalizeComparableValue(ownerArtistName);
  const normalizedTrackTitle = normalizeComparableValue(track?.title);
  const normalizedTrackAlbum = normalizeComparableValue(getTrackAlbumTitle(track));
  const normalizedTrackArtists = getTrackArtistNames(track).map(normalizeComparableValue);

  let score = 0;
  if (normalizedTrackTitle === normalizedTitle) {
    score += 100;
  } else {
    return -1;
  }

  artistCandidates.forEach((artist) => {
    const normalizedArtist = normalizeComparableValue(artist);
    if (normalizedArtist && normalizedTrackArtists.includes(normalizedArtist)) {
      score += 35;
    }
  });

  if (normalizedOwnerArtistName && normalizedTrackArtists.includes(normalizedOwnerArtistName)) {
    score += 20;
  }
  if (normalizedAlbumTitle && normalizedTrackAlbum === normalizedAlbumTitle) {
    score += 15;
  }
  return score;
};

const buildTrackSearchQueries = ({ title, artistName, ownerArtistName }) => {
  const titleVariants = createSearchTextVariants(title);
  const artistVariants = Array.from(new Set(
    collectArtistCandidates({ artistName, ownerArtistName })
      .flatMap((value) => createSearchTextVariants(value))
  ));
  const queries = new Set();
  titleVariants.forEach((titleVariant) => {
    if (artistVariants.length === 0) {
      queries.add(titleVariant);
      return;
    }
    artistVariants.forEach((artistVariant) => {
      queries.add(`${titleVariant} ${artistVariant}`.trim());
    });
    queries.add(titleVariant);
  });
  return Array.from(queries).filter(Boolean);
};

const serializeTrackSearchMatch = (track, score) => {
  const trackId = normalizeString(String(track?.id ?? track?.realId ?? ''));
  const artists = getTrackArtistNames(track);
  return {
    trackId,
    title: normalizeString(track?.title),
    version: normalizeString(track?.version) || null,
    artists,
    artistName: artists.join(', '),
    albumTitle: getTrackAlbumTitle(track) || null,
    score,
    isExactMatch: score >= 135
  };
};

const searchTrackMatches = async ({ title, artistName, albumTitle, ownerArtistName, limit = 6 }, { logger = console } = {}) => {
  const normalizedTitle = normalizeComparableValue(title);
  const artistCandidates = collectArtistCandidates({ artistName, ownerArtistName });
  if (!normalizedTitle) {
    return { items: [], exactMatch: null };
  }

  try {
    const queryCandidates = buildTrackSearchQueries({ title, artistName, ownerArtistName });
    const trackMap = new Map();
    for (const query of queryCandidates) {
      const searchUrl = new URL(YANDEX_SEARCH_ENDPOINT);
      searchUrl.searchParams.set('type', 'track');
      searchUrl.searchParams.set('page', '0');
      searchUrl.searchParams.set('page-size', '10');
      searchUrl.searchParams.set('text', query);
      const results = await fetchTrackSearchResults(searchUrl, logger);
      if (!Array.isArray(results) || results.length === 0) {
        continue;
      }
      results.forEach((track) => {
        const trackId = normalizeString(String(track?.id ?? track?.realId ?? ''));
        if (trackId && !trackMap.has(trackId)) {
          trackMap.set(trackId, track);
        }
      });
    }

    const scoredMatches = Array.from(trackMap.values())
      .map((track) => ({
        track,
        score: scoreTrackCandidate(track, {
          title,
          albumTitle,
          artistCandidates,
          ownerArtistName
        })
      }))
      .filter((entry) => entry.score >= 100)
      .sort((left, right) => right.score - left.score);

    const items = scoredMatches
      .slice(0, limit)
      .map((entry) => serializeTrackSearchMatch(entry.track, entry.score));
    const exactMatch = items.find((item) => item.isExactMatch) || null;
    return { items, exactMatch };
  } catch (error) {
    if (logger && logger.warn) {
      logger.warn('[zapicoff-site] yandex search failed', error?.message || String(error));
    }
    return { items: [], exactMatch: null };
  }
};

module.exports = {
  searchTrackMatches,
  AUDIO_CODECS_BY_EXTENSION
};
