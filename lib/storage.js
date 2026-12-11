'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

// The path can be changed with HISTORY_FILE (used by the tests).
const HISTORY_FILE = process.env.HISTORY_FILE
  ? path.resolve(process.env.HISTORY_FILE)
  : path.join(__dirname, '..', 'data', 'history.json');

class StorageError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'StorageError';
    this.cause = cause;
  }
}

// ---- Promise queue ----------------------------------------------------------
// Every write waits for the previous one. Without it, two requests could both
// read [a], both add their record and both write: one record would be lost.
let queue = Promise.resolve();

function enqueue(task) {
  const run = queue.then(task);
  queue = run.catch(() => {}); // a failed task must not block the next ones
  return run;
}

// ---- Reading and writing ----------------------------------------------------
async function readAll() {
  let text;
  try {
    text = await fs.readFile(HISTORY_FILE, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return []; // no file yet -> empty history
    throw new StorageError('Cannot read history file', err);
  }

  if (text.trim() === '') return [];

  try {
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error('history.json must contain an array');
    return data;
  } catch (err) {
    throw new StorageError('History file is corrupted', err);
  }
}

async function writeAll(records) {
  await fs.mkdir(path.dirname(HISTORY_FILE), { recursive: true });
  // Write to a temporary file and rename it: a crash in the middle of writing
  // never leaves a half-written history.json.
  const tmp = `${HISTORY_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(records, null, 2), 'utf8');
  await fs.rename(tmp, HISTORY_FILE);
}

// ---- Public functions -------------------------------------------------------
function addRecord(input, result) {
  return enqueue(async () => {
    const records = await readAll();
    const record = {
      id: crypto.randomUUID(),
      input,
      result,
      createdAt: new Date().toISOString(),
    };
    records.push(record);
    await writeAll(records);
    return record;
  });
}

// Newest first. Reads also go through the queue, so they never see a half-done write.
function getHistory(limit) {
  return enqueue(async () => {
    const records = await readAll();
    const newestFirst = records.slice().reverse();
    return limit === undefined ? newestFirst : newestFirst.slice(0, limit);
  });
}

function clearHistory() {
  return enqueue(() => writeAll([]));
}

module.exports = { addRecord, getHistory, clearHistory, StorageError, HISTORY_FILE };