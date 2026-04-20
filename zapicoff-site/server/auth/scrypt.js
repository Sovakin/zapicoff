'use strict';

// Ported from d:\projects\ZapicOFF\mod-accounts.js (hashPassword / verifyPassword).
// scrypt-based password hashing with a per-user UUID salt.

const crypto = require('crypto');
const { randomUUID } = require('crypto');

const KEY_LENGTH = 64;

const hashPassword = (password) => {
  const salt = randomUUID();
  const derived = crypto.scryptSync(password, salt, KEY_LENGTH);
  return `${salt}:${derived.toString('hex')}`;
};

const verifyPassword = (password, hash) => {
  if (typeof hash !== 'string' || !hash.includes(':')) {
    return false;
  }
  const [salt, expectedHex] = hash.split(':');
  if (!salt || !expectedHex) {
    return false;
  }
  let expected;
  try {
    expected = Buffer.from(expectedHex, 'hex');
  } catch {
    return false;
  }
  const derived = crypto.scryptSync(password, salt, expected.length);
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
};

module.exports = { hashPassword, verifyPassword };
