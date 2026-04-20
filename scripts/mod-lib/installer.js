'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { randomUUID } = require('node:crypto');

const asar = require('@electron/asar');

const {
  computeAsarHeaderHash,
  patchExecutableIntegrity,
} = require('../patch-yandex-integrity');

const {
  MOD_FILES_AT_ROOT,
  MOD_DIRS_AT_ROOT,
  ensureDir,
  fileExists,
  resolveDefaultSourceDir,
  resolveStoragePaths,
  resolveYandexMusicPaths,
} = require('./paths');
const { isYandexMusicRunning, killYandexMusic, sleepSync } = require('./ym-process');

const MARKER_VERSION = 1;

// ---------- hashing ----------

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(1024 * 1024);
    let bytesRead;
    // eslint-disable-next-line no-cond-assign
    while ((bytesRead = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      hash.update(buffer.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

// ---------- robust file replacement (Windows EPERM workaround) ----------
//
// fs.renameSync over an existing file fails with EPERM on Windows when the
// target is held by another process without FILE_SHARE_DELETE — Windows
// Defender, Search Indexer, and residual Electron memory maps from a
// recently-closed Яндекс Музыка all do this. Our lock-probe confirmed we
// can still open the file with r+, so we:
//
//   1. Strip the READONLY attribute on the target (no-op if unset).
//   2. Try renameSync with backoff: 8 attempts, 250..2000 ms.
//   3. Fall back to in-place overwrite: open target r+, truncate, stream
//      the new contents in from src. Not atomic, but works when rename
//      can't.
//
// Backup of app.asar is always written before this runs, so a crash
// mid-overwrite leaves the user with app.asar.bak as a recovery path.

function stripReadonlyAttribute(targetPath, logger) {
  try {
    const stat = fs.statSync(targetPath);
    if (!(stat.mode & 0o200)) {
      fs.chmodSync(targetPath, 0o666);
      logger.info(`Cleared READONLY attribute on ${targetPath}`);
    }
  } catch {
    // Target may not exist yet, or stat may fail — not fatal here.
  }
}

function overwriteInPlace(src, dst) {
  const srcFd = fs.openSync(src, 'r');
  let dstFd;
  try {
    dstFd = fs.openSync(dst, 'r+');
    const srcSize = fs.fstatSync(srcFd).size;
    fs.ftruncateSync(dstFd, 0);
    const buffer = Buffer.alloc(1024 * 1024);
    let offset = 0;
    while (offset < srcSize) {
      const read = fs.readSync(srcFd, buffer, 0, buffer.length, offset);
      if (read === 0) break;
      let writeOffset = 0;
      while (writeOffset < read) {
        const written = fs.writeSync(dstFd, buffer, writeOffset, read - writeOffset, offset + writeOffset);
        if (written === 0) {
          throw new Error(`writeSync returned 0 at offset ${offset + writeOffset}`);
        }
        writeOffset += written;
      }
      offset += read;
    }
    fs.fsyncSync(dstFd);
  } finally {
    try { fs.closeSync(srcFd); } catch {}
    if (dstFd !== undefined) {
      try { fs.closeSync(dstFd); } catch {}
    }
  }
}

function replaceFileRobust(src, dst, logger, { exePath, retries = 3, baseDelayMs = 500 } = {}) {
  stripReadonlyAttribute(dst, logger);

  let lastErr;
  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      fs.renameSync(src, dst);
      return 'rename';
    } catch (err) {
      lastErr = err;
      const code = err && err.code;
      if (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES') {
        throw err;
      }
      if (attempt + 1 < retries) {
        const delay = baseDelayMs * (attempt + 1);
        logger.warn(
          `rename attempt ${attempt + 1}/${retries} failed with ${code}; retrying in ${delay}ms...`
        );
        sleepSync(delay);
      }
    }
  }

  // Rename failed persistently. On Windows this typically means Defender /
  // Search indexer / some file watcher has the target open without
  // FILE_SHARE_DELETE. We can still do an in-place overwrite IF Яндекс
  // Музыка itself is not running — otherwise we'd be mutating a live
  // mmap under the client's feet, which corrupts the running process.
  if (exePath && isYandexMusicRunning(exePath)) {
    const err = new Error(
      `Rename to ${dst} failed with ${lastErr && lastErr.code}, and Яндекс Музыка started/remained running before fallback. ` +
      `Close the client and retry.`
    );
    err.code = 'YM_RUNNING';
    throw err;
  }

  logger.warn(
    `rename exhausted ${retries} retries (${lastErr && lastErr.code}); falling back to in-place overwrite.`
  );
  try {
    overwriteInPlace(src, dst);
  } catch (err) {
    const wrapped = new Error(
      `Cannot replace ${dst}: rename retries exhausted (${lastErr && lastErr.message}) ` +
      `and in-place overwrite also failed (${err.message}). ` +
      `Close Яндекс Музыка plus any other process holding the file, then retry.`
    );
    wrapped.code = 'REPACK_FAILED';
    wrapped.cause = err;
    throw wrapped;
  }

  try {
    fs.rmSync(src, { force: true });
  } catch {}
  return 'in-place';
}

// ---------- marker file ----------

function readMarker(markerPath) {
  try {
    const raw = fs.readFileSync(markerPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeMarker(markerPath, data) {
  ensureDir(path.dirname(markerPath));
  fs.writeFileSync(markerPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

// ---------- source tree validation ----------

function assertSourceTreeUsable(sourceDir) {
  if (!fileExists(sourceDir)) {
    const err = new Error(`Source directory not found: ${sourceDir}`);
    err.code = 'SOURCE_MISSING';
    throw err;
  }
  for (const name of MOD_FILES_AT_ROOT) {
    const full = path.join(sourceDir, name);
    if (!fileExists(full)) {
      const err = new Error(`Missing mod source file: ${full}`);
      err.code = 'SOURCE_INCOMPLETE';
      throw err;
    }
  }
  for (const name of MOD_DIRS_AT_ROOT) {
    const full = path.join(sourceDir, name);
    if (!fileExists(full)) {
      const err = new Error(`Missing mod source directory: ${full}`);
      err.code = 'SOURCE_INCOMPLETE';
      throw err;
    }
  }
  // Cabinet dist bundle — if it's missing, the in-process site server will 503.
  const distIndex = path.join(sourceDir, 'mod', 'site', 'dist', 'index.html');
  if (!fileExists(distIndex)) {
    const err = new Error(
      `Cabinet bundle not built: ${distIndex} is missing. Run "npm run mod:site:build" first.`
    );
    err.code = 'SITE_NOT_BUILT';
    throw err;
  }
}

// ---------- copy helpers ----------

function copyFileSync(source, target) {
  ensureDir(path.dirname(target));
  fs.copyFileSync(source, target);
}

function copyDirectoryRecursiveSync(source, target) {
  ensureDir(target);
  const entries = fs.readdirSync(source, { withFileTypes: true });
  for (const entry of entries) {
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    if (entry.isDirectory()) {
      copyDirectoryRecursiveSync(from, to);
    } else if (entry.isFile()) {
      fs.copyFileSync(from, to);
    }
    // Symlinks / sockets / etc — intentionally ignored.
  }
}

function overlayModFiles(sourceDir, unpackedDir) {
  for (const name of MOD_FILES_AT_ROOT) {
    copyFileSync(path.join(sourceDir, name), path.join(unpackedDir, name));
  }
  for (const name of MOD_DIRS_AT_ROOT) {
    copyDirectoryRecursiveSync(path.join(sourceDir, name), path.join(unpackedDir, name));
  }
}

// ---------- install ----------

/**
 * Install (or re-install) the mod into Yandex Music.
 *
 * Idempotent: if `force` is false and the current asar SHA256 already matches
 * the stored marker, returns { status: 'up-to-date' } without touching anything.
 *
 * Throws Error objects with `.code` set to one of:
 *   YM_NOT_FOUND, SOURCE_MISSING, SOURCE_INCOMPLETE, SITE_NOT_BUILT,
 *   YM_RUNNING, ASAR_MISSING, REPACK_FAILED, INTEGRITY_FAILED.
 */
function install({
  sourceDir = resolveDefaultSourceDir(),
  ymDir,
  storageDir,
  force = false,
  killIfRunning = false,
  logger = console,
} = {}) {
  const ymPaths = resolveYandexMusicPaths(ymDir);
  const storage = resolveStoragePaths(storageDir);
  ensureDir(storage.storageDir);

  logger.info(`Using source dir: ${sourceDir}`);
  logger.info(`Using YM dir:     ${ymPaths.ymDir}`);

  if (!fileExists(ymPaths.asarPath)) {
    const err = new Error(`app.asar not found at ${ymPaths.asarPath}`);
    err.code = fileExists(ymPaths.ymDir) ? 'ASAR_MISSING' : 'YM_NOT_FOUND';
    throw err;
  }
  if (!fileExists(ymPaths.exePath)) {
    const err = new Error(`Яндекс Музыка.exe not found at ${ymPaths.exePath}`);
    err.code = 'YM_NOT_FOUND';
    throw err;
  }

  assertSourceTreeUsable(sourceDir);

  // Fast path — mod already in place.
  const currentHash = sha256File(ymPaths.asarPath);
  const marker = readMarker(storage.markerPath);
  if (!force && marker && marker.asarSha256 === currentHash) {
    logger.info('Mod already installed and asar SHA256 matches marker — nothing to do.');
    return { status: 'up-to-date', marker };
  }

  // Ensure the client is not running. We probe Яндекс Музыка.exe, NOT
  // app.asar — Electron mmaps the asar with FILE_SHARE_WRITE, so an r+
  // open against it succeeds even while the client is live and would
  // let us race an in-place overwrite against a running memory map.
  if (isYandexMusicRunning(ymPaths.exePath)) {
    if (!killIfRunning) {
      const err = new Error(
        'Яндекс Музыка is currently running. Close it (or pass --kill) before installing.'
      );
      err.code = 'YM_RUNNING';
      throw err;
    }
    logger.warn('Yandex Music is running — killing it to proceed.');
    const killed = killYandexMusic({ exePath: ymPaths.exePath, timeoutMs: 15000 });
    if (!killed) {
      const err = new Error('Failed to release Яндекс Музыка.exe lock after taskkill.');
      err.code = 'YM_RUNNING';
      throw err;
    }
  }

  // First-install backup: preserve the pristine vendor asar. Subsequent
  // installs (including guardian-triggered heal after an update) must refresh
  // the backup too, otherwise an old pre-update asar is worse than no backup.
  const backupExists = fileExists(ymPaths.asarBackupPath);
  if (!backupExists) {
    logger.info(`Creating backup: ${ymPaths.asarBackupPath}`);
    fs.copyFileSync(ymPaths.asarPath, ymPaths.asarBackupPath);
  } else if (marker && marker.asarSha256 !== currentHash) {
    // Current asar differs from our last-known-good marker — that means
    // Yandex replaced it via auto-update. The existing backup is stale
    // (it's our previously patched asar, not a vendor one). Refresh it.
    logger.info('Detected vendor asar change — refreshing backup from current app.asar.');
    fs.copyFileSync(ymPaths.asarPath, ymPaths.asarBackupPath);
  } else {
    logger.info(`Backup already present: ${ymPaths.asarBackupPath}`);
  }

  // Unpack into a temp dir. Keep it under %TEMP% so an aborted install
  // doesn't litter the Yandex resources folder. But pack into a sibling of
  // the live app.asar (same directory, same volume) — rename across the
  // TEMP/Programs boundary is where we previously ran into EPERM on
  // Windows when Defender / Search indexer briefly held app.asar without
  // FILE_SHARE_DELETE.
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ym-mod-'));
  const unpackDir = path.join(tempRoot, 'unpacked');
  const siblingAsarPath = path.join(
    path.dirname(ymPaths.asarPath),
    `app.asar.new-${randomUUID()}`
  );
  try {
    logger.info(`Extracting app.asar → ${unpackDir}`);
    asar.extractAll(ymPaths.asarBackupPath, unpackDir);

    logger.info('Overlaying mod files...');
    overlayModFiles(sourceDir, unpackDir);

    logger.info(`Repacking → ${siblingAsarPath}`);
    runPackSync(unpackDir, siblingAsarPath);

    // Re-probe right before the destructive step — guards against the
    // client being launched between the pre-flight check and here.
    if (isYandexMusicRunning(ymPaths.exePath)) {
      const err = new Error(
        'Яндекс Музыка was started during install. Close it and retry.'
      );
      err.code = 'YM_RUNNING';
      throw err;
    }

    logger.info('Replacing app.asar with repacked archive.');
    const method = replaceFileRobust(siblingAsarPath, ymPaths.asarPath, logger, {
      exePath: ymPaths.exePath,
    });
    logger.info(`app.asar replacement method: ${method}`);
  } catch (err) {
    const wrapped = new Error(`Repack failed: ${err && err.message ? err.message : String(err)}`);
    wrapped.code = 'REPACK_FAILED';
    wrapped.cause = err;
    throw wrapped;
  } finally {
    try {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    } catch {}
    // Best-effort cleanup of the sibling temp if rename/overwrite left it behind.
    try {
      if (fileExists(siblingAsarPath)) {
        fs.rmSync(siblingAsarPath, { force: true });
      }
    } catch {}
  }

  let integrityResult;
  try {
    logger.info('Patching INTEGRITY/ELECTRONASAR resource in Яндекс Музыка.exe...');
    integrityResult = patchExecutableIntegrity(ymPaths.exePath, ymPaths.asarPath);
  } catch (err) {
    // At this point the new asar is live but the .exe still references the
    // vendor hash. Launching the client would fail integrity validation and
    // leave the user stuck with a non-starting YM. Roll the asar back to the
    // vendor copy from app.asar.bak so the client is at least runnable.
    logger.error(`Integrity patch failed: ${err.message}`);
    try {
      if (fileExists(ymPaths.asarBackupPath)) {
        logger.warn('Rolling app.asar back to the vendor backup to keep the client bootable.');
        const rollbackPath = path.join(
          path.dirname(ymPaths.asarPath),
          `app.asar.rollback-${randomUUID()}`
        );
        fs.copyFileSync(ymPaths.asarBackupPath, rollbackPath);
        try {
          replaceFileRobust(rollbackPath, ymPaths.asarPath, logger, {
            exePath: ymPaths.exePath,
          });
          logger.info('Rollback complete. You can safely launch Яндекс Музыка; the mod is not active.');
        } finally {
          try {
            if (fileExists(rollbackPath)) fs.rmSync(rollbackPath, { force: true });
          } catch {}
        }
      }
    } catch (rollbackErr) {
      logger.error(`Rollback also failed: ${rollbackErr.message}`);
    }
    const wrapped = new Error(`Integrity patch failed: ${err.message}`);
    wrapped.code = 'INTEGRITY_FAILED';
    wrapped.cause = err;
    throw wrapped;
  }

  const newHash = sha256File(ymPaths.asarPath);
  const headerHash = computeAsarHeaderHash(ymPaths.asarPath);
  const nextMarker = {
    version: MARKER_VERSION,
    installId: marker && marker.installId ? marker.installId : randomUUID(),
    firstInstalledAt: marker && marker.firstInstalledAt ? marker.firstInstalledAt : new Date().toISOString(),
    lastInstalledAt: new Date().toISOString(),
    sourceDir,
    ymDir: ymPaths.ymDir,
    asarSha256: newHash,
    asarHeaderSha256: headerHash,
    integrity: {
      previousResource: integrityResult.previous,
      nextResource: integrityResult.next,
    },
  };
  writeMarker(storage.markerPath, nextMarker);
  logger.info(`Marker written: ${storage.markerPath}`);

  return { status: marker ? 'reinstalled' : 'installed', marker: nextMarker };
}

// ---------- uninstall ----------

function uninstall({
  ymDir,
  storageDir,
  killIfRunning = false,
  keepUserData = true,
  logger = console,
} = {}) {
  const ymPaths = resolveYandexMusicPaths(ymDir);
  const storage = resolveStoragePaths(storageDir);

  if (!fileExists(ymPaths.asarBackupPath)) {
    logger.warn(`No backup at ${ymPaths.asarBackupPath} — cannot safely restore.`);
    const err = new Error('No app.asar.bak found; reinstall Yandex Music to get a clean client.');
    err.code = 'NO_BACKUP';
    throw err;
  }

  if (isYandexMusicRunning(ymPaths.exePath)) {
    if (!killIfRunning) {
      const err = new Error(
        'Яндекс Музыка is currently running. Close it (or pass --kill) before uninstalling.'
      );
      err.code = 'YM_RUNNING';
      throw err;
    }
    logger.warn('Yandex Music is running — killing it to proceed.');
    killYandexMusic({ exePath: ymPaths.exePath, timeoutMs: 15000 });
  }

  logger.info('Restoring app.asar from backup...');
  // Same Windows EPERM situation as install — stage into a sibling of the
  // destination, then replace via the robust helper.
  const restorePath = path.join(
    path.dirname(ymPaths.asarPath),
    `app.asar.restore-${randomUUID()}`
  );
  try {
    fs.copyFileSync(ymPaths.asarBackupPath, restorePath);
    const method = replaceFileRobust(restorePath, ymPaths.asarPath, logger, {
      exePath: ymPaths.exePath,
    });
    logger.info(`app.asar restore method: ${method}`);
  } finally {
    try {
      if (fileExists(restorePath)) {
        fs.rmSync(restorePath, { force: true });
      }
    } catch {}
  }

  logger.info('Re-patching INTEGRITY to match restored asar...');
  patchExecutableIntegrity(ymPaths.exePath, ymPaths.asarPath);

  // Remove backup: if the user reinstalls later, the backup will be written
  // fresh. Leaving a stale backup lying around is footgun material.
  try {
    fs.rmSync(ymPaths.asarBackupPath, { force: true });
  } catch {}

  try {
    fs.rmSync(storage.markerPath, { force: true });
  } catch {}

  if (!keepUserData) {
    logger.warn(`Removing storage dir (user data): ${storage.storageDir}`);
    try {
      fs.rmSync(storage.storageDir, { recursive: true, force: true });
    } catch {}
  }

  return { status: 'uninstalled' };
}

// ---------- guardian ----------

/**
 * Guardian check: run on logon. Compares the live app.asar hash against
 * the stored marker hash. If they diverge, Yandex has auto-updated the
 * client and our mod is gone — reinstall from the source dir recorded
 * in the marker.
 */
function guardianCheck({
  storageDir,
  logger = console,
} = {}) {
  const storage = resolveStoragePaths(storageDir);
  const marker = readMarker(storage.markerPath);

  if (!marker) {
    logger.warn('No marker file found — guardian has nothing to watch. Exit.');
    return { status: 'no-marker' };
  }

  const ymPaths = resolveYandexMusicPaths(marker.ymDir);

  if (!fileExists(ymPaths.asarPath)) {
    logger.warn('app.asar missing at recorded path — Yandex Music may have been uninstalled.');
    return { status: 'ym-missing' };
  }

  const currentHash = sha256File(ymPaths.asarPath);
  if (currentHash === marker.asarSha256) {
    logger.info('Mod intact (asar SHA256 matches marker).');
    return { status: 'up-to-date' };
  }

  logger.warn(
    `Detected asar drift. Expected ${marker.asarSha256.slice(0, 16)}…, got ${currentHash.slice(0, 16)}…`
  );

  if (isYandexMusicRunning(ymPaths.exePath)) {
    logger.warn('Yandex Music is running right now — skipping this guardian cycle.');
    return { status: 'deferred-ym-running' };
  }

  if (!fileExists(marker.sourceDir)) {
    logger.error(
      `Marker points at source dir ${marker.sourceDir}, but it does not exist. Cannot heal.`
    );
    return { status: 'source-missing' };
  }

  logger.info('Reinstalling mod to heal after Yandex Music update...');
  const result = install({
    sourceDir: marker.sourceDir,
    ymDir: marker.ymDir,
    storageDir,
    force: true,
    killIfRunning: false,
    logger,
  });
  return { status: 'healed', install: result };
}

// ---------- sync bridge for async asar.createPackageWithOptions ----------
//
// @electron/asar only exposes a promise-based `createPackageWithOptions`.
// The CLI is written as a synchronous command pipeline, so we block on
// the pack by spawning a short-lived node child that runs the pack and
// exits. execFileSync blocks the parent until that child terminates.
//
// We resolve `@electron/asar` from this project's node_modules by setting
// NODE_PATH in the child environment, so the helper works regardless of
// the caller's cwd.

function runPackSync(unpackDir, outPath) {
  const { execFileSync } = require('node:child_process');
  const script = `
    const asar = require('@electron/asar');
    asar.createPackageWithOptions(${JSON.stringify(unpackDir)}, ${JSON.stringify(outPath)}, {})
      .then(() => process.exit(0))
      .catch((err) => { console.error(err && err.stack || err); process.exit(1); });
  `;
  execFileSync(process.execPath, ['-e', script], {
    stdio: 'inherit',
    windowsHide: true,
    env: {
      ...process.env,
      NODE_PATH: path.join(__dirname, '..', '..', 'node_modules'),
    },
  });
}

module.exports = {
  install,
  uninstall,
  guardianCheck,
  readMarker,
  sha256File,
};
