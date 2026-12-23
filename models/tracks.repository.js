'use strict';

// Repository = the only place that knows WHERE the data lives.
// It reads and writes data/tracks.json. No req/res, no validation.
// In A3 only this file is replaced by PostgreSQL.

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const DATA_FILE = process.env.TRACKS_FILE
  ? path.resolve(process.env.TRACKS_FILE)
  : path.join(__dirname, '..', 'data', 'tracks.json');

// Promise queue: one read/write at a time, so parallel requests never lose data.
let queue = Promise.resolve();
function enqueue(task) {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}

async function readAll() {
  try {
    const text = await fs.readFile(DATA_FILE, 'utf8');
    return text.trim() === '' ? [] : JSON.parse(text);
  } catch (err) {
    if (err.code === 'ENOENT') return []; // no file yet
    throw err; // corrupted JSON or disk error -> 500
  }
}

async function writeAll(tracks) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(tracks, null, 2), 'utf8');
  await fs.rename(tmp, DATA_FILE); // never leaves a half-written file
}

function findAll() {
  return enqueue(() => readAll());
}

function findById(id) {
  return enqueue(async () => (await readAll()).find((t) => t.id === id) ?? null);
}

function create(data) {
  return enqueue(async () => {
    const tracks = await readAll();
    const now = new Date().toISOString();
    const track = { id: crypto.randomUUID(), ...data, createdAt: now, updatedAt: now };
    tracks.push(track);
    await writeAll(tracks);
    return track;
  });
}

function update(id, data) {
  return enqueue(async () => {
    const tracks = await readAll();
    const index = tracks.findIndex((t) => t.id === id);
    if (index === -1) return null;
    tracks[index] = { ...tracks[index], ...data, id, updatedAt: new Date().toISOString() };
    await writeAll(tracks);
    return tracks[index];
  });
}

function remove(id) {
  return enqueue(async () => {
    const tracks = await readAll();
    const left = tracks.filter((t) => t.id !== id);
    if (left.length === tracks.length) return false;
    await writeAll(left);
    return true;
  });
}

module.exports = { findAll, findById, create, update, remove };