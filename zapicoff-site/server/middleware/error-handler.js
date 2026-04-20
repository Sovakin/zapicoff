'use strict';

const { sendJson } = require('../util/http');

const formatError = (error) => {
  if (!error) {
    return { statusCode: 500, message: 'Internal server error' };
  }
  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  const message = statusCode >= 500
    ? 'Internal server error'
    : (error.message || 'Request failed');
  return { statusCode, message };
};

const handleError = (res, error, logger) => {
  const { statusCode, message } = formatError(error);
  if (statusCode >= 500 && logger && typeof logger.error === 'function') {
    logger.error('[zapicoff-site] request error', error);
  }
  if (res.headersSent) {
    res.end();
    return;
  }
  sendJson(res, statusCode, { error: message });
};

module.exports = { handleError, formatError };
