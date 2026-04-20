'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const { port, host, dbPath, storageDir, publicBaseUrl } = require('./config');
const { createApp } = require('./app');
const { runMigrations } = require('./db/migrate');

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

const bootstrap = () => {
  ensureDir(path.dirname(dbPath));
  ensureDir(storageDir);
  ensureDir(path.join(storageDir, 'audio'));
  ensureDir(path.join(storageDir, 'covers'));
};

const start = async () => {
  bootstrap();
  runMigrations({ logger: console });

  const { requestHandler } = createApp({ logger: console });
  const server = http.createServer(requestHandler);

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolve();
    });
  });

  const shutdown = (signal) => {
    console.log(`[zapicoff-site] received ${signal}, shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  console.log(`[zapicoff-site] listening on http://${host}:${port}`);
  console.log(`[zapicoff-site] public base: ${publicBaseUrl}`);
  console.log(`[zapicoff-site] db: ${dbPath}`);
  console.log(`[zapicoff-site] storage: ${storageDir}`);
};

if (require.main === module) {
  start().catch((error) => {
    console.error('[zapicoff-site] failed to start', error);
    process.exit(1);
  });
}

module.exports = { start };
