'use strict';

// Windows Task Scheduler registration for the guardian. On Phase 1 we invoke
// it via `wscript.exe` running a tiny VBScript shim that launches node.exe
// without a flashing console window. Phase 2 (pkg'd exe) can call the
// binary directly with a hidden subsystem flag.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { ensureDir, resolveStoragePaths } = require('./paths');

const TASK_NAME = 'YandexMusicModGuardian';

// Git Bash (MSYS2) ships its own POSIX `whoami` that does not understand the
// Windows flags. Invoke the real Windows binary by absolute path so the
// guardian setup works identically from cmd.exe, PowerShell, and bash.
function resolveWindowsWhoami() {
  const systemRoot = process.env.SystemRoot || process.env.SYSTEMROOT || 'C:\\Windows';
  return path.join(systemRoot, 'System32', 'whoami.exe');
}

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, (ch) => {
    switch (ch) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case "'": return '&apos;';
      case '"': return '&quot;';
      default: return ch;
    }
  });
}

function currentUserSid() {
  try {
    const out = execFileSync(resolveWindowsWhoami(), ['/user', '/fo', 'csv', '/nh'], {
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    // CSV format: "DOMAIN\user","S-1-5-21-..."
    const match = out.match(/"(S-1-[0-9-]+)"/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

function currentUserFullName() {
  try {
    const out = execFileSync(resolveWindowsWhoami(), [], {
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.trim();
  } catch {
    return `${process.env.USERDOMAIN || '.'}\\${process.env.USERNAME || os.userInfo().username}`;
  }
}

function writeGuardianShim({ shimPath, cliPath, nodeExe }) {
  ensureDir(path.dirname(shimPath));
  // wscript.exe runs the VBS silently (no console flash). The VBS spawns
  // node.exe with window style 0 (hidden) and bWaitOnReturn=False.
  // Arguments are double-quoted inside VBS using "" to escape quotes.
  const quotedNode = `""${nodeExe.replace(/"/g, '""')}""`;
  const quotedCli = `""${cliPath.replace(/"/g, '""')}""`;
  const vbs = [
    'Set WshShell = CreateObject("WScript.Shell")',
    `WshShell.Run "${quotedNode} ${quotedCli} guardian", 0, False`,
    '',
  ].join('\r\n');
  fs.writeFileSync(shimPath, vbs, 'utf8');
}

function buildTaskXml({ shimPath, author, userId, logonTrigger = true }) {
  // Task Scheduler XML format. Schema 1.2+. Hidden action, allowed on
  // battery, runs as the current user with limited privileges.
  const trigger = logonTrigger
    ? `
    <LogonTrigger>
      <Enabled>true</Enabled>
      <UserId>${escapeXml(author)}</UserId>
    </LogonTrigger>`
    : '';

  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Author>${escapeXml(author)}</Author>
    <Description>Restores the Yandex Music track replacement mod after the client auto-updates.</Description>
    <URI>\\${TASK_NAME}</URI>
  </RegistrationInfo>
  <Triggers>${trigger}
  </Triggers>
  <Principals>
    <Principal id="Author">
      ${userId ? `<UserId>${escapeXml(userId)}</UserId>` : `<UserId>${escapeXml(author)}</UserId>`}
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>true</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <IdleSettings>
      <StopOnIdleEnd>false</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <Hidden>true</Hidden>
    <RunOnlyIfIdle>false</RunOnlyIfIdle>
    <WakeToRun>false</WakeToRun>
    <ExecutionTimeLimit>PT15M</ExecutionTimeLimit>
    <Priority>7</Priority>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>wscript.exe</Command>
      <Arguments>"${escapeXml(shimPath)}"</Arguments>
    </Exec>
  </Actions>
</Task>
`;
}

function registerGuardianTask({
  sourceDir,
  storageDir,
  nodeExe = process.execPath,
  logger = console,
} = {}) {
  const storage = resolveStoragePaths(storageDir);
  ensureDir(storage.storageDir);

  const cliPath = path.resolve(sourceDir, 'scripts', 'mod-cli.js');

  writeGuardianShim({
    shimPath: storage.guardianShimPath,
    cliPath,
    nodeExe,
  });

  const fullName = currentUserFullName();
  const sid = currentUserSid();
  const xml = buildTaskXml({
    shimPath: storage.guardianShimPath,
    author: fullName,
    userId: sid || fullName,
  });

  // Task Scheduler expects UTF-16 LE with BOM for XML imports.
  const utf16 = Buffer.concat([
    Buffer.from([0xff, 0xfe]),
    Buffer.from(xml, 'utf16le'),
  ]);
  fs.writeFileSync(storage.guardianTaskXmlPath, utf16);

  logger.info(`Registering scheduled task ${TASK_NAME}...`);
  try {
    execFileSync(
      'schtasks',
      ['/Create', '/TN', TASK_NAME, '/XML', storage.guardianTaskXmlPath, '/F'],
      { stdio: 'inherit', windowsHide: true }
    );
  } catch (err) {
    throw new Error(`schtasks /Create failed: ${err.message}`);
  }

  return { taskName: TASK_NAME, shimPath: storage.guardianShimPath, xmlPath: storage.guardianTaskXmlPath };
}

function unregisterGuardianTask({ storageDir, logger = console } = {}) {
  const storage = resolveStoragePaths(storageDir);

  try {
    execFileSync('schtasks', ['/Delete', '/TN', TASK_NAME, '/F'], {
      stdio: 'inherit',
      windowsHide: true,
    });
    logger.info(`Removed scheduled task ${TASK_NAME}.`);
  } catch {
    logger.warn(`Scheduled task ${TASK_NAME} was not present (or schtasks /Delete failed).`);
  }

  for (const p of [storage.guardianShimPath, storage.guardianTaskXmlPath]) {
    try {
      fs.rmSync(p, { force: true });
    } catch {}
  }

  return { taskName: TASK_NAME };
}

function describeGuardianTask() {
  try {
    const out = execFileSync('schtasks', ['/Query', '/TN', TASK_NAME, '/FO', 'LIST'], {
      encoding: 'utf8',
      windowsHide: true,
      // Suppress schtasks' cp866 "task not found" banner — it's not an error,
      // it's just the absence of the task.
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return { present: true, raw: out.trim() };
  } catch {
    return { present: false };
  }
}

module.exports = {
  TASK_NAME,
  registerGuardianTask,
  unregisterGuardianTask,
  describeGuardianTask,
};
