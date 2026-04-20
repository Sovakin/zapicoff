'use strict';

// Range-aware media streamer. Ported and slimmed from d:\projects\ZapicOFF\mod-media.js.

const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const { Readable } = require('node:stream');

const MIME_TYPES = {
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.webp': 'image/webp'
};

const getMimeType = (filePath) => MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';

const parseRangeHeader = (value, size) => {
  if (!value || !value.startsWith('bytes=')) {
    return null;
  }
  const match = /bytes=(\d*)-(\d*)/.exec(value);
  if (!match) {
    return { invalid: true };
  }
  let start = match[1] === '' ? Number.NaN : Number(match[1]);
  let end = match[2] === '' ? Number.NaN : Number(match[2]);
  if (Number.isNaN(start) && Number.isNaN(end)) {
    return { invalid: true };
  }
  if (Number.isNaN(start)) {
    const suffixLength = end;
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
      return { invalid: true };
    }
    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  } else {
    if (!Number.isFinite(start) || start < 0) {
      return { invalid: true };
    }
    end = Number.isNaN(end) ? size - 1 : end;
  }
  if (!Number.isFinite(end) || start > end || start >= size) {
    return { invalid: true };
  }
  return { start, end: Math.min(end, size - 1) };
};

const streamFile = async (res, filePath, { rangeHeader, extraHeaders = {} } = {}) => {
  let stats;
  try {
    stats = await fsPromises.stat(filePath);
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      res.statusCode = 404;
      res.setHeader('Cache-Control', 'no-store');
      res.end();
      return;
    }
    throw error;
  }

  if (!stats.isFile()) {
    res.statusCode = 404;
    res.end();
    return;
  }

  const mimeType = getMimeType(filePath);
  const applyExtraHeaders = () => {
    for (const [key, value] of Object.entries(extraHeaders)) {
      if (value !== undefined && value !== null) {
        res.setHeader(key, value);
      }
    }
  };

  if (stats.size === 0) {
    res.statusCode = 200;
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', '0');
    res.setHeader('Content-Type', mimeType);
    applyExtraHeaders();
    Readable.from([]).pipe(res);
    return;
  }

  const parsedRange = parseRangeHeader(rangeHeader, stats.size);
  if (parsedRange && parsedRange.invalid) {
    res.statusCode = 416;
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Range', `bytes */${stats.size}`);
    res.setHeader('Content-Type', mimeType);
    applyExtraHeaders();
    res.end();
    return;
  }

  const start = parsedRange ? parsedRange.start : 0;
  const end = parsedRange ? parsedRange.end : stats.size - 1;
  const contentLength = end - start + 1;

  res.statusCode = parsedRange ? 206 : 200;
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Length', String(contentLength));
  if (parsedRange) {
    res.setHeader('Content-Range', `bytes ${start}-${end}/${stats.size}`);
  }
  res.setHeader('Content-Type', mimeType);
  applyExtraHeaders();

  const stream = fs.createReadStream(filePath, { start, end });
  stream.on('error', (error) => {
    if (!res.headersSent) {
      res.statusCode = 500;
    }
    res.end();
  });
  stream.pipe(res);
};

module.exports = { streamFile, getMimeType, parseRangeHeader };
