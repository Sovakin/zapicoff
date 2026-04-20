'use strict';

const sendJson = (res, statusCode, payload) => {
  const body = Buffer.from(JSON.stringify(payload ?? null), 'utf8');
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', body.length);
  res.end(body);
};

const sendEmpty = (res, statusCode, extraHeaders = {}) => {
  res.statusCode = statusCode;
  for (const [key, value] of Object.entries(extraHeaders)) {
    res.setHeader(key, value);
  }
  res.end();
};

const sendError = (res, statusCode, message) => {
  sendJson(res, statusCode, { error: message });
};

const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

const readRequestBody = (req, { maxBytes = 1024 * 1024 } = {}) => new Promise((resolve, reject) => {
  const chunks = [];
  let total = 0;
  req.on('data', (chunk) => {
    total += chunk.length;
    if (total > maxBytes) {
      reject(httpError(413, 'Request body too large'));
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => resolve(Buffer.concat(chunks)));
  req.on('error', reject);
});

const parseJsonBody = async (req, options) => {
  const buffer = await readRequestBody(req, options);
  if (!buffer.length) {
    return {};
  }
  try {
    const parsed = JSON.parse(buffer.toString('utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    throw httpError(400, 'Invalid JSON body');
  }
};

const trimRequestValue = (value) => {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).trim();
};

module.exports = {
  sendJson,
  sendEmpty,
  sendError,
  httpError,
  readRequestBody,
  parseJsonBody,
  trimRequestValue
};
