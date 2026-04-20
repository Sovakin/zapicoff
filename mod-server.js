'use strict';

// Legacy in-process Node cabinet server. Retained only as a no-op shim so
// the bundled index.js (which calls `require('./mod-server').start()` at
// startup) keeps working without edits. The real cabinet now lives in the
// standalone `zapicoff-site/` SaaS and the mod runtime reaches it over
// HTTPS via mod-site-client.js.

const electronLog = require('electron-log');

const logger = electronLog.scope('TrackReplacementServerShim');

const start = async () => {
  logger.info('mod-server shim is a no-op; data lives in the remote zapicoff-site SaaS');
};

module.exports = {
  start
};
