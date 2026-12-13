'use strict';

// Pure function: input object -> result object.
// No files, no request, no console. Only numbers and strings in, an object out.

// Supported time signatures.
// BPM always counts QUARTER notes (the convention of DAWs and delay pedals),
// so a bar is measured in quarter notes:
//   4/4 -> 4 quarter notes, 3/4 -> 3 quarter notes, 6/8 -> 6 eighths = 3 quarter notes.
const TIME_SIGNATURES = {
  '4/4': { beats: 4, noteValue: 4 },
  '3/4': { beats: 3, noteValue: 4 },
  '6/8': { beats: 6, noteValue: 8 },
};

// Tempo categories (added by me, the variant card has no categories).
// Ranges are based on classical tempo markings, simplified to four groups.
const TEMPO_CATEGORIES = [
  { code: 'slow', label: 'Slow (Largo / Adagio)', min: 40, max: 75 },
  { code: 'moderate', label: 'Moderate (Andante / Moderato)', min: 76, max: 119 },
  { code: 'fast', label: 'Fast (Allegro)', min: 120, max: 167 },
  { code: 'very-fast', label: 'Very fast (Presto)', min: 168, max: 240 },
];

const MS_PER_MINUTE = 60000;

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function tempoCategory(bpm) {
  // Check from the fastest category down: the first minimum that bpm reaches wins.
  // This way there are no gaps between categories.
  for (let i = TEMPO_CATEGORIES.length - 1; i >= 0; i--) {
    if (bpm >= TEMPO_CATEGORIES[i].min) {
      const { code, label } = TEMPO_CATEGORIES[i];
      return { code, label };
    }
  }
  return { code: TEMPO_CATEGORIES[0].code, label: TEMPO_CATEGORIES[0].label };
}

// "m:ss.s" for a duration in seconds, e.g. 75.5 -> "1:15.5"
function formatDuration(totalSeconds) {
  const rounded = round(totalSeconds, 1);
  const minutes = Math.floor(rounded / 60);
  const seconds = rounded - minutes * 60;
  const secText = seconds.toFixed(1).padStart(4, '0');
  return `${minutes}:${secText}`;
}

/**
 * @param {{ bpm: number, timeSignature: string, bars: number }} input
 * @returns result object (all displayed values rounded, intermediates not)
 */
function calculate({ bpm, timeSignature, bars }) {
  const signature = TIME_SIGNATURES[timeSignature];
  if (!signature) {
    throw new TypeError(`Unsupported time signature: ${timeSignature}`);
  }

  // 1. One beat (quarter note) in milliseconds.
  const msPerBeat = MS_PER_MINUTE / bpm;

  // 2. Delay times: note value relative to a quarter note.
  const quarter = msPerBeat;
  const eighth = msPerBeat / 2;
  const sixteenth = msPerBeat / 4;
  const dottedEighth = eighth * 1.5; // a dot adds half of the note's value

  // 3. Bar length: how many quarter notes fit in one bar.
  const quarterNotesPerBar = signature.beats * (4 / signature.noteValue);
  const barLengthMs = quarterNotesPerBar * msPerBeat;

  // 4. Total length of all bars.
  const totalLengthMs = barLengthMs * bars;

  // Round only now, at the end (R6.1).
  return {
    msPerBeat: round(msPerBeat, 2),
    delaysMs: {
      quarter: round(quarter, 2),
      eighth: round(eighth, 2),
      sixteenth: round(sixteenth, 2),
      dottedEighth: round(dottedEighth, 2),
    },
    quarterNotesPerBar,
    barLengthSec: round(barLengthMs / 1000, 3),
    totalLengthSec: round(totalLengthMs / 1000, 2),
    totalLengthFormatted: formatDuration(totalLengthMs / 1000),
    category: tempoCategory(bpm),
  };
}

module.exports = {
  calculate,
  tempoCategory,
  formatDuration,
  TIME_SIGNATURES,
  TEMPO_CATEGORIES,
};