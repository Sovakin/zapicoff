'use strict';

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

const getMimeType = (filePath) => {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
};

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

  return {
    start,
    end: Math.min(end, size - 1)
  };
};

const openMediaStream = async (filePath, rangeHeader) => {
  try {
    const stats = await fsPromises.stat(filePath);
    if (!stats.isFile()) {
      return {
        status: 404,
        headers: {
          'cache-control': 'no-store'
        },
        stream: null
      };
    }

    const mimeType = getMimeType(filePath);
    if (stats.size === 0) {
      return {
        status: 200,
        headers: {
          'accept-ranges': 'bytes',
          'cache-control': 'no-store',
          'content-length': '0',
          'content-type': mimeType
        },
        stream: Readable.from([])
      };
    }

    const parsedRange = parseRangeHeader(rangeHeader, stats.size);
    if (parsedRange && parsedRange.invalid) {
      return {
        status: 416,
        headers: {
          'accept-ranges': 'bytes',
          'cache-control': 'no-store',
          'content-range': `bytes */${stats.size}`,
          'content-type': mimeType
        },
        stream: null
      };
    }

    const start = parsedRange ? parsedRange.start : 0;
    const end = parsedRange ? parsedRange.end : stats.size - 1;
    const contentLength = end - start + 1;

    return {
      status: parsedRange ? 206 : 200,
      headers: {
        'accept-ranges': 'bytes',
        'cache-control': 'no-store',
        'content-length': String(contentLength),
        'content-range': parsedRange ? `bytes ${start}-${end}/${stats.size}` : undefined,
        'content-type': mimeType
      },
      stream: fs.createReadStream(filePath, { start, end })
    };
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return {
        status: 404,
        headers: {
          'cache-control': 'no-store'
        },
        stream: null
      };
    }
    throw error;
  }
};

module.exports = {
  getMimeType,
  openMediaStream
};