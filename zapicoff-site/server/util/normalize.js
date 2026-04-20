'use strict';

// Ported from d:\projects\ZapicOFF\mod-config.js (repairMisdecodedUtf8 + normalizeString).
// Older Яндекс payloads sometimes deliver UTF-8 bytes decoded as latin1; this helper
// re-interprets them when it measurably improves a "human-readable score".

const HIGH_CONTROL_RANGE = /[\u0080-\u009F\u00A0-\u00FF]/;

const scoreHumanReadable = (value) => {
  if (!value) {
    return 0;
  }
  let score = 0;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0x0020 && code <= 0x007E) {
      score += 1; // printable ASCII
    } else if (code >= 0x0400 && code <= 0x04FF) {
      score += 2; // Cyrillic
    } else if (code >= 0x00C0 && code <= 0x00FF) {
      score -= 2; // mojibake range
    } else if (code >= 0x0080 && code <= 0x00BF) {
      score -= 3; // latin1 control / mid
    }
  }
  return score;
};

const repairMisdecodedUtf8 = (value) => {
  if (typeof value !== 'string' || !value) {
    return value;
  }
  if (!HIGH_CONTROL_RANGE.test(value)) {
    return value;
  }
  try {
    const repaired = Buffer.from(value, 'latin1').toString('utf8');
    if (scoreHumanReadable(repaired) > scoreHumanReadable(value)) {
      return repaired;
    }
  } catch {
    // fall through
  }
  return value;
};

const normalizeString = (value) => {
  if (value === null || value === undefined) {
    return '';
  }
  const repaired = repairMisdecodedUtf8(String(value));
  return repaired.trim();
};

const normalizeEmail = (value) => normalizeString(value).toLowerCase();

module.exports = {
  normalizeString,
  normalizeEmail,
  repairMisdecodedUtf8
};
