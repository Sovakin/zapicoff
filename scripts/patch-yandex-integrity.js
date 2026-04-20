'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getRawHeader } = require('@electron/asar');
const { NtExecutable, NtExecutableResource } = require('resedit');

function computeAsarHeaderHash(asarPath) {
  const header = getRawHeader(asarPath);
  return crypto.createHash('sha256').update(header.headerString).digest('hex');
}

function patchExecutableIntegrity(exePath, asarPath) {
  const exeBuffer = fs.readFileSync(exePath);
  const exe = NtExecutable.from(exeBuffer, { ignoreCert: true });
  const resources = NtExecutableResource.from(exe);
  const currentEntries = resources.getResourceEntriesAsString('INTEGRITY', 'ELECTRONASAR');

  if (!currentEntries.length) {
    throw new Error('INTEGRITY/ELECTRONASAR resource was not found');
  }

  const [lang, currentValue] = currentEntries[0];
  const parsed = JSON.parse(currentValue);
  const headerHash = computeAsarHeaderHash(asarPath);
  const nextValue = JSON.stringify(parsed.map((entry) => ({
    ...entry,
    file: path.relative(path.dirname(exePath), asarPath).replace(/\//g, '\\'),
    alg: 'SHA256',
    value: headerHash,
  })));

  resources.replaceResourceEntryFromString('INTEGRITY', 'ELECTRONASAR', lang, nextValue);
  resources.outputResource(exe, false, true);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));

  return {
    lang,
    previous: currentValue,
    next: nextValue,
    hash: headerHash,
  };
}

function main() {
  const resourcesDir =
    process.argv[2] ||
    'C:\\Users\\finto\\AppData\\Local\\Programs\\YandexMusic\\resources';
  const appDir = path.dirname(resourcesDir);
  const exePath = path.join(appDir, 'Яндекс Музыка.exe');
  const asarPath = path.join(resourcesDir, 'app.asar');

  const result = patchExecutableIntegrity(exePath, asarPath);
  console.log(JSON.stringify(result, null, 2));
}

module.exports = {
  computeAsarHeaderHash,
  patchExecutableIntegrity,
};

if (require.main === module) {
  main();
}
