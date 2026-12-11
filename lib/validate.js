'use strict';

const { TIME_SIGNATURES } = require('./calculator');

// The same limits are used in public/index.html (min, max, step).
const LIMITS = {
  bpm: { min: 40, max: 240 },
  bars: { min: 1, max: 1000 },
};

const INTEGER_PATTERN = /^\d+$/;

// Checks one whole-number field. Returns { value } or { error }.
// The string is checked BEFORE Number(), because Number('') is 0.
function checkInteger(raw, { label, min, max }) {
  const text = typeof raw === 'string' ? raw.trim() : '';

  if (text === '') {
    return { error: `${label} is required` };
  }
  if (!INTEGER_PATTERN.test(text)) {
    return { error: `${label} must be a whole number` };
  }
  const value = Number(text);
  if (value < min || value > max) {
    return { error: `${label} must be between ${min} and ${max}` };
  }
  return { value };
}

/**
 * Validates raw input (strings from a form body or a query string).
 * @param {Record<string, string|undefined>} raw
 * @returns {{ ok: boolean, values: object, errors: Record<string,string> }}
 */
function validateInput(raw = {}) {
  const errors = {};
  const values = {};

  const bpm = checkInteger(raw.bpm, { label: 'BPM', ...LIMITS.bpm });
  if (bpm.error) errors.bpm = bpm.error;
  else values.bpm = bpm.value;

  const signature = typeof raw.timeSignature === 'string' ? raw.timeSignature.trim() : '';
  if (signature === '') {
    errors.timeSignature = 'Time signature is required';
  } else if (!Object.hasOwn(TIME_SIGNATURES, signature)) {
    errors.timeSignature = `Time signature must be one of: ${Object.keys(TIME_SIGNATURES).join(', ')}`;
  } else {
    values.timeSignature = signature;
  }

  const bars = checkInteger(raw.bars, { label: 'Bars', ...LIMITS.bars });
  if (bars.error) errors.bars = bars.error;
  else values.bars = bars.value;

  const ok = Object.keys(errors).length === 0;
  return { ok, values: ok ? values : {}, errors };
}

module.exports = { validateInput, LIMITS };