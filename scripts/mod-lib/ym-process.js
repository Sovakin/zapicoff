'use strict';

const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

const YM_EXE_NAME = 'Яндекс Музыка.exe';

// Detect whether the Yandex Music client is currently running by probing
// the .exe file. Windows refuses to open a loaded executable with
// GENERIC_WRITE — the loader holds it as FILE_SHARE_READ only — so this
// fails cleanly with EBUSY/EPERM/EACCES while YM is live.
//
// Do NOT probe app.asar instead: Electron memory-maps the asar with
// FILE_SHARE_WRITE, so our open(r+) succeeds even with the client running,
// and we end up racing a live mmap with our in-place overwrite.
function isYandexMusicRunning(exePath) {
  if (!exePath) {
    return false;
  }
  let fd;
  try {
    fd = fs.openSync(exePath, 'r+');
    return false;
  } catch (err) {
    if (err && (err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES')) {
      return true;
    }
    if (err && err.code === 'ENOENT') {
      return false;
    }
    // Unknown error — assume running to stay safe.
    return true;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }
}

// True synchronous sleep via Atomics.wait on a SharedArrayBuffer. Works on
// the main thread in Node 16+. The old implementation used `ping -n 1 -w N`
// which returns immediately on 127.0.0.1 (localhost always answers), so the
// retry loop would burn through 8 iterations in ~200ms. Don't reintroduce it.
const SLEEP_SAB = new Int32Array(new SharedArrayBuffer(4));
function sleepSync(ms) {
  const rounded = Math.max(0, Math.ceil(ms));
  if (rounded === 0) return;
  Atomics.wait(SLEEP_SAB, 0, 0, rounded);
}

function killYandexMusic({ exePath, timeoutMs = 15000 } = {}) {
  try {
    execFileSync('taskkill', ['/F', '/IM', YM_EXE_NAME, '/T'], {
      stdio: 'ignore',
      windowsHide: true,
    });
  } catch {
    // taskkill returns non-zero if the process wasn't running — ignore.
  }

  if (!exePath) {
    return true;
  }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isYandexMusicRunning(exePath)) {
      return true;
    }
    sleepSync(200);
  }
  return !isYandexMusicRunning(exePath);
}

module.exports = {
  YM_EXE_NAME,
  isYandexMusicRunning,
  killYandexMusic,
  sleepSync,
};
