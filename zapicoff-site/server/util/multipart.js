'use strict';

// Ported from d:\projects\ZapicOFF\mod-server.js:676-754.
// Hand-rolled multipart parser that reads raw bytes as latin1 and decodes
// text fields via Buffer.from(str, 'latin1').toString('utf8'). This pattern
// preserves binary file payloads while still giving us UTF-8 for Cyrillic
// field values — do not swap for busboy/formidable without understanding why.

const { httpError, readRequestBody } = require('./http');

const IMAGE_EXTENSIONS_BY_TYPE = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

const AUDIO_EXTENSIONS_BY_TYPE = {
  'audio/aac': '.aac',
  'audio/flac': '.flac',
  'audio/mpeg': '.mp3',
  'audio/mp4': '.m4a',
  'audio/ogg': '.ogg',
  'audio/wav': '.wav'
};

const AUDIO_CODECS_BY_EXTENSION = {
  '.aac': 'aac',
  '.flac': 'flac',
  '.m4a': 'aac-mp4',
  '.mp3': 'mp3'
};

const parseMultipartBody = async (req, { maxBytes = 128 * 1024 * 1024 } = {}) => {
  const contentType = String(req.headers['content-type'] ?? '');
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType);
  if (!boundaryMatch) {
    throw httpError(400, 'Missing multipart boundary');
  }

  const boundary = boundaryMatch[1] ?? boundaryMatch[2];
  const body = await readRequestBody(req, { maxBytes });
  const raw = body.toString('latin1');
  const parts = raw.split(`--${boundary}`);
  const fields = {};
  const files = {};
  const decodeMultipartText = (value) => Buffer.from(String(value ?? ''), 'latin1').toString('utf8');

  for (let part of parts) {
    if (!part || part === '--' || part === '--\r\n') {
      continue;
    }

    if (part.startsWith('\r\n')) {
      part = part.slice(2);
    }
    if (part.endsWith('\r\n')) {
      part = part.slice(0, -2);
    }
    if (part.endsWith('--')) {
      part = part.slice(0, -2);
    }

    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd < 0) {
      continue;
    }

    const headerBlock = part.slice(0, headerEnd);
    let bodyBlock = part.slice(headerEnd + 4);
    if (bodyBlock.endsWith('\r\n')) {
      bodyBlock = bodyBlock.slice(0, -2);
    }

    const headers = {};
    for (const line of headerBlock.split('\r\n')) {
      const separatorIndex = line.indexOf(':');
      if (separatorIndex < 0) {
        continue;
      }
      const headerName = line.slice(0, separatorIndex).trim().toLowerCase();
      headers[headerName] = line.slice(separatorIndex + 1).trim();
    }

    const disposition = headers['content-disposition'];
    if (!disposition) {
      continue;
    }

    const nameMatch = /name="([^"]+)"/.exec(disposition);
    if (!nameMatch) {
      continue;
    }

    const fieldName = nameMatch[1];
    const fileNameMatch = /filename="([^"]*)"/.exec(disposition);
    if (fileNameMatch && fileNameMatch[1]) {
      files[fieldName] = {
        buffer: Buffer.from(bodyBlock, 'latin1'),
        contentType: headers['content-type'] ?? 'application/octet-stream',
        filename: decodeMultipartText(fileNameMatch[1])
      };
      continue;
    }

    fields[fieldName] = decodeMultipartText(bodyBlock);
  }

  return { fields, files };
};

module.exports = {
  parseMultipartBody,
  IMAGE_EXTENSIONS_BY_TYPE,
  AUDIO_EXTENSIONS_BY_TYPE,
  AUDIO_CODECS_BY_EXTENSION
};
