#!/usr/bin/env node
'use strict';

// Yandex Music track-replacement mod — management CLI.
//
// Subcommands:
//   install     Patch app.asar + .exe INTEGRITY, register the guardian task.
//   uninstall   Restore backup, unregister the guardian task.
//   guardian    One-shot auto-heal check (used by the scheduled task).
//   status      Print the current marker, asar hash, task state.
//
// Phase 1 is pure Node: users run `node scripts/mod-cli.js <cmd>`.
// Phase 2 wraps this module into a single .exe via pkg.
// Phase 3 wraps that .exe into an Inno Setup wizard.

const path = require('node:path');

const {
  resolveDefaultSourceDir,
  resolveStoragePaths,
  resolveYandexMusicPaths,
  fileExists,
} = require('./mod-lib/paths');
const { createLogger } = require('./mod-lib/log');
const { install, uninstall, guardianCheck, readMarker, sha256File } = require('./mod-lib/installer');
const {
  registerGuardianTask,
  unregisterGuardianTask,
  describeGuardianTask,
  TASK_NAME,
} = require('./mod-lib/guardian-task');
const { isYandexMusicRunning } = require('./mod-lib/ym-process');

// ---------- argv parsing ----------

function parseArgs(argv) {
  const [subcommand, ...rest] = argv;
  const flags = {};
  const positional = [];
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (token === '--') {
      positional.push(...rest.slice(i + 1));
      break;
    }
    if (token.startsWith('--')) {
      const [rawKey, maybeValue] = token.slice(2).split('=', 2);
      const key = rawKey.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      if (maybeValue !== undefined) {
        flags[key] = maybeValue;
      } else {
        const next = rest[i + 1];
        if (next !== undefined && !next.startsWith('--')) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(token);
    }
  }
  return { subcommand, flags, positional };
}

// ---------- help text ----------

const HELP_TEXT = `Yandex Music Track Replacement Mod — management CLI

Usage:
  node scripts/mod-cli.js <command> [options]

Commands:
  install     Patch Yandex Music's app.asar + integrity resource, and
              register the guardian scheduled task for auto-heal.
  uninstall   Restore app.asar from backup, unregister guardian.
  guardian    One-shot check: heal the mod if Yandex has updated the client.
              Typically invoked by the scheduled task — don't run manually
              unless debugging.
  status      Print current state: marker, asar hash, guardian task status.
  help        Show this text.

Common options:
  --source <dir>       Mod source directory (default: repo root).
  --ym-dir <dir>       Yandex Music install dir (default: %LOCALAPPDATA%\\Programs\\YandexMusic).
  --storage-dir <dir>  Storage / marker / logs dir
                       (default: %APPDATA%\\YandexMusic\\track-replacement-mod).
  --force              Install even if marker says we're up-to-date.
  --kill               Force-kill Яндекс Музыка if it's running.
  --skip-task          Skip scheduled task registration (install only).
  --quiet              Suppress console echo of the log file.
`;

// ---------- command dispatch ----------

function cmdInstall(flags) {
  const sourceDir = path.resolve(flags.source || resolveDefaultSourceDir());
  const storage = resolveStoragePaths(flags.storageDir);
  const logger = createLogger({ logPath: storage.logPath, scope: 'install', echoConsole: !flags.quiet });

  logger.info('=== install ===');
  const result = install({
    sourceDir,
    ymDir: flags.ymDir,
    storageDir: flags.storageDir,
    force: Boolean(flags.force),
    killIfRunning: Boolean(flags.kill),
    logger,
  });
  logger.info(`Install result: ${result.status}`);

  if (!flags.skipTask) {
    try {
      registerGuardianTask({
        sourceDir,
        storageDir: flags.storageDir,
        logger,
      });
      logger.info(`Guardian task "${TASK_NAME}" registered.`);
    } catch (err) {
      logger.error(`Failed to register guardian task: ${err.message}`);
      logger.error('Install itself succeeded — re-run `node scripts/mod-cli.js install` to retry guardian registration.');
      process.exitCode = 2;
      return;
    }
  }

  logger.info('Done. Launch Яндекс Музыка to verify.');
}

function cmdUninstall(flags) {
  const storage = resolveStoragePaths(flags.storageDir);
  const logger = createLogger({ logPath: storage.logPath, scope: 'uninstall', echoConsole: !flags.quiet });

  logger.info('=== uninstall ===');
  try {
    unregisterGuardianTask({ storageDir: flags.storageDir, logger });
  } catch (err) {
    logger.warn(`Guardian task removal failed: ${err.message}`);
  }

  try {
    const result = uninstall({
      ymDir: flags.ymDir,
      storageDir: flags.storageDir,
      killIfRunning: Boolean(flags.kill),
      keepUserData: !flags.wipeData,
      logger,
    });
    logger.info(`Uninstall result: ${result.status}`);
  } catch (err) {
    logger.error(`Uninstall failed: ${err.message}`);
    process.exitCode = 1;
  }
}

function cmdGuardian(flags) {
  const storage = resolveStoragePaths(flags.storageDir);
  const logger = createLogger({
    logPath: storage.logPath,
    scope: 'guardian',
    echoConsole: !flags.quiet && process.stdout.isTTY,
  });

  try {
    const result = guardianCheck({ storageDir: flags.storageDir, logger });
    logger.info(`Guardian result: ${result.status}`);
  } catch (err) {
    logger.error(`Guardian failed: ${err.message}`);
    process.exitCode = 1;
  }
}

function cmdStatus(flags) {
  const storage = resolveStoragePaths(flags.storageDir);
  const marker = readMarker(storage.markerPath);

  const ymPaths = resolveYandexMusicPaths(marker ? marker.ymDir : flags.ymDir);
  const asarExists = fileExists(ymPaths.asarPath);
  const asarHash = asarExists ? sha256File(ymPaths.asarPath) : null;
  const exeExists = fileExists(ymPaths.exePath);
  const ymRunning = exeExists ? isYandexMusicRunning(ymPaths.exePath) : false;

  const task = describeGuardianTask();

  const report = {
    storageDir: storage.storageDir,
    markerPath: storage.markerPath,
    marker,
    yandexMusic: {
      ymDir: ymPaths.ymDir,
      exePath: ymPaths.exePath,
      asarPath: ymPaths.asarPath,
      asarExists,
      asarSha256: asarHash,
      running: ymRunning,
      backupExists: fileExists(ymPaths.asarBackupPath),
    },
    match: marker && asarHash
      ? marker.asarSha256 === asarHash ? 'in-sync' : 'drift-detected'
      : 'no-marker',
    // Omit the raw schtasks dump — it comes back in cp866 on Russian Windows
    // and turns into mojibake when we ask Node for utf8. Present/absent is
    // the only bit we actually care about in this surface.
    guardianTask: { present: task.present },
  };

  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
}

// ---------- entrypoint ----------

function main() {
  const { subcommand, flags } = parseArgs(process.argv.slice(2));

  switch (subcommand) {
    case 'install':
      return cmdInstall(flags);
    case 'uninstall':
      return cmdUninstall(flags);
    case 'guardian':
      return cmdGuardian(flags);
    case 'status':
      return cmdStatus(flags);
    case undefined:
    case 'help':
    case '--help':
    case '-h':
      process.stdout.write(HELP_TEXT);
      return;
    default:
      process.stderr.write(`Unknown command: ${subcommand}\n\n${HELP_TEXT}`);
      process.exitCode = 1;
  }
}

const TYPED_ERROR_CODES = new Set([
  'YM_NOT_FOUND',
  'ASAR_MISSING',
  'SOURCE_MISSING',
  'SOURCE_INCOMPLETE',
  'SITE_NOT_BUILT',
  'YM_RUNNING',
  'NO_BACKUP',
  'REPACK_FAILED',
  'INTEGRITY_FAILED',
]);

try {
  main();
} catch (err) {
  if (err && TYPED_ERROR_CODES.has(err.code)) {
    process.stderr.write(`mod-cli: ${err.message}\n`);
    process.stderr.write(`error-code: ${err.code}\n`);
  } else {
    process.stderr.write(`mod-cli: ${err && err.stack ? err.stack : String(err)}\n`);
    if (err && err.code) {
      process.stderr.write(`error-code: ${err.code}\n`);
    }
  }
  process.exitCode = 1;
}
