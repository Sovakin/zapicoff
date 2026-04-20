'use strict';

// Ported from mod-config.js (createRuleSlug).
// Unicode-aware slugifier: keeps Cyrillic letters, collapses whitespace and punctuation.

const createRuleSlug = (value) => {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
};

module.exports = { createRuleSlug };
