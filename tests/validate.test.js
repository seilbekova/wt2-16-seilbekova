'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateInput } = require('../lib/validate');

test('valid input is converted to numbers', () => {
  const r = validateInput({ bpm: '120', timeSignature: '4/4', bars: '8' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.values, { bpm: 120, timeSignature: '4/4', bars: 8 });
  assert.deepEqual(r.errors, {});
});

test('empty strings are errors, not 0', () => {
  const r = validateInput({ bpm: '', timeSignature: '', bars: '' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors, {
    bpm: 'BPM is required',
    timeSignature: 'Time signature is required',
    bars: 'Bars is required',
  });
});

test('all errors are returned at once', () => {
  const r = validateInput({ bpm: '300', timeSignature: '5/4', bars: '2.5' });
  assert.equal(Object.keys(r.errors).length, 3);
  assert.equal(r.errors.bpm, 'BPM must be between 40 and 240');
  assert.match(r.errors.timeSignature, /must be one of/);
  assert.equal(r.errors.bars, 'Bars must be a whole number');
});

test('boundaries 40/240 and 1/1000 are allowed, 39/241 and 0/1001 are not', () => {
  assert.equal(validateInput({ bpm: '40', timeSignature: '4/4', bars: '1' }).ok, true);
  assert.equal(validateInput({ bpm: '240', timeSignature: '4/4', bars: '1000' }).ok, true);
  assert.ok(validateInput({ bpm: '39', timeSignature: '4/4', bars: '1' }).errors.bpm);
  assert.ok(validateInput({ bpm: '241', timeSignature: '4/4', bars: '1' }).errors.bpm);
  assert.ok(validateInput({ bpm: '120', timeSignature: '4/4', bars: '0' }).errors.bars);
  assert.ok(validateInput({ bpm: '120', timeSignature: '4/4', bars: '1001' }).errors.bars);
});

test('text, negative numbers and missing fields are rejected', () => {
  const r = validateInput({ bpm: 'abc', bars: '-5' });
  assert.equal(r.errors.bpm, 'BPM must be a whole number');
  assert.equal(r.errors.bars, 'Bars must be a whole number');
  assert.equal(r.errors.timeSignature, 'Time signature is required');
});