'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { calculate, tempoCategory, formatDuration } = require('../lib/calculator');

// All expected values below were calculated by hand:
//   ms per beat = 60000 / BPM
//   1/8 = beat / 2, 1/16 = beat / 4, dotted 1/8 = 1/8 × 1.5
//   bar = quarter notes per bar × beat   (4/4 → 4, 3/4 → 3, 6/8 → 3)
//   total = bar × bars

describe('typical inputs', () => {
  test('120 BPM, 4/4, 8 bars', () => {
    // 60000 / 120 = 500 ms; 500/2 = 250; 500/4 = 125; 250 × 1.5 = 375
    // bar = 4 × 500 = 2000 ms = 2 s; total = 2 × 8 = 16 s
    const r = calculate({ bpm: 120, timeSignature: '4/4', bars: 8 });
    assert.equal(r.msPerBeat, 500);
    assert.deepEqual(r.delaysMs, { quarter: 500, eighth: 250, sixteenth: 125, dottedEighth: 375 });
    assert.equal(r.quarterNotesPerBar, 4);
    assert.equal(r.barLengthSec, 2);
    assert.equal(r.totalLengthSec, 16);
    assert.equal(r.totalLengthFormatted, '0:16.0');
    assert.equal(r.category.code, 'fast');
  });

  test('90 BPM, 3/4, 16 bars (rounding to 2 decimals)', () => {
    // 60000 / 90 = 666.666… → 666.67; 333.33; 166.67; 333.333… × 1.5 = 500
    // bar = 3 × 666.666… = 2000 ms (not 3 × 666.67 = 2000.01!) → 2 s; total 32 s
    const r = calculate({ bpm: 90, timeSignature: '3/4', bars: 16 });
    assert.equal(r.msPerBeat, 666.67);
    assert.deepEqual(r.delaysMs, { quarter: 666.67, eighth: 333.33, sixteenth: 166.67, dottedEighth: 500 });
    assert.equal(r.barLengthSec, 2);
    assert.equal(r.totalLengthSec, 32);
    assert.equal(r.category.code, 'moderate');
  });

  test('60 BPM, 6/8, 4 bars (6 eighths = 3 quarter notes)', () => {
    // 60000 / 60 = 1000; 500; 250; 750; bar = 3 × 1000 = 3 s; total = 12 s
    const r = calculate({ bpm: 60, timeSignature: '6/8', bars: 4 });
    assert.equal(r.msPerBeat, 1000);
    assert.deepEqual(r.delaysMs, { quarter: 1000, eighth: 500, sixteenth: 250, dottedEighth: 750 });
    assert.equal(r.quarterNotesPerBar, 3);
    assert.equal(r.barLengthSec, 3);
    assert.equal(r.totalLengthSec, 12);
    assert.equal(r.category.code, 'slow');
  });

  test('174 BPM (drum and bass), 4/4, 64 bars', () => {
    // 60000 / 174 = 344.827… → 344.83; /2 = 172.41; /4 = 86.21; 172.413… × 1.5 = 258.62
    // bar = 4 × 344.827… = 1379.31 ms → 1.379 s; total = 64 × 1.37931 = 88.28 s = 1:28.3
    const r = calculate({ bpm: 174, timeSignature: '4/4', bars: 64 });
    assert.equal(r.msPerBeat, 344.83);
    assert.deepEqual(r.delaysMs, { quarter: 344.83, eighth: 172.41, sixteenth: 86.21, dottedEighth: 258.62 });
    assert.equal(r.barLengthSec, 1.379);
    assert.equal(r.totalLengthSec, 88.28);
    assert.equal(r.totalLengthFormatted, '1:28.3');
    assert.equal(r.category.code, 'very-fast');
  });
});

describe('boundary values of the input range', () => {
  test('minimum BPM 40, 1 bar', () => {
    // 60000 / 40 = 1500 ms; dotted 1/8 = 1500 / 2 × 1.5 = 1125; bar = 4 × 1500 = 6 s
    const r = calculate({ bpm: 40, timeSignature: '4/4', bars: 1 });
    assert.equal(r.msPerBeat, 1500);
    assert.equal(r.delaysMs.dottedEighth, 1125);
    assert.equal(r.barLengthSec, 6);
    assert.equal(r.category.code, 'slow');
  });

  test('maximum BPM 240, 1000 bars', () => {
    // 60000 / 240 = 250 ms; bar = 4 × 250 = 1 s; total = 1000 s = 16:40.0
    const r = calculate({ bpm: 240, timeSignature: '4/4', bars: 1000 });
    assert.equal(r.msPerBeat, 250);
    assert.equal(r.delaysMs.sixteenth, 62.5);
    assert.equal(r.barLengthSec, 1);
    assert.equal(r.totalLengthSec, 1000);
    assert.equal(r.totalLengthFormatted, '16:40.0');
    assert.equal(r.category.code, 'very-fast');
  });
});

describe('tempo category boundaries', () => {
  const cases = [
    [40, 'slow'], [75, 'slow'],
    [76, 'moderate'], [119, 'moderate'],
    [120, 'fast'], [167, 'fast'],
    [168, 'very-fast'], [240, 'very-fast'],
  ];
  for (const [bpm, expected] of cases) {
    test(`${bpm} BPM is ${expected}`, () => {
      assert.equal(tempoCategory(bpm).code, expected);
    });
  }
});

describe('other properties', () => {
  test('3/4 and 6/8 bars have the same length at the same BPM', () => {
    const waltz = calculate({ bpm: 100, timeSignature: '3/4', bars: 10 });
    const sixEight = calculate({ bpm: 100, timeSignature: '6/8', bars: 10 });
    assert.equal(waltz.barLengthSec, sixEight.barLengthSec); // both 1.8 s
    assert.equal(waltz.barLengthSec, 1.8);
  });

  test('formatDuration pads seconds', () => {
    assert.equal(formatDuration(5), '0:05.0');
    assert.equal(formatDuration(75.5), '1:15.5');
  });

  test('unknown time signature throws', () => {
    assert.throws(() => calculate({ bpm: 120, timeSignature: '5/4', bars: 1 }), TypeError);
  });

  test('the function is pure: same input, same output, input not changed', () => {
    const input = Object.freeze({ bpm: 128, timeSignature: '4/4', bars: 32 });
    assert.deepEqual(calculate(input), calculate(input));
  });
});