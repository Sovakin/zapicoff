'use strict';

const fs = require('node:fs');
const path = require('node:path');

const MAX_LOG_BYTES = 1024 * 1024; // 1 MiB

function rotateIfOversized(logPath) {
  try {
    const stat = fs.statSync(logPath);
    if (stat.size <= MAX_LOG_BYTES) {
      return;
    }
    const archivePath = `${logPath}.1`;
    try {
      fs.rmSync(archivePath, { force: true });
    } catch {}
    fs.renameSync(logPath, archivePath);
  } catch {
    // File does not exist yet, nothing to rotate.
  }
}

function timestamp() {
  return new Date().toISOString();
}

function createLogger({ logPath, scope = 'mod-cli', echoConsole = true }) {
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  rotateIfOversized(logPath);

  const append = (line) => {
    try {
      fs.appendFileSync(logPath, line + '\n', 'utf8');
    } catch {
      // Silently swallow log write errors — we don't want logging to crash the CLI.
    }
  };

  const emit = (level, args) => {
    const text = args
      .map((v) => {
        if (v instanceof Error) {
          return `${v.message}\n${v.stack || ''}`;
        }
        if (typeof v === 'object' && v !== null) {
          try {
            return JSON.stringify(v);
          } catch {
            return String(v);
          }
        }
        return String(v);
      })
      .join(' ');
    const line = `[${timestamp()}] [${level}] [${scope}] ${text}`;
    append(line);
    if (echoConsole) {
      const out = level === 'error' || level === 'warn' ? process.stderr : process.stdout;
      out.write(line + '\n');
    }
  };

  return {
    info: (...args) => emit('info', args),
    warn: (...args) => emit('warn', args),
    error: (...args) => emit('error', args),
    debug: (...args) => emit('debug', args),
    logPath,
  };
}

module.exports = {
  createLogger,
};
