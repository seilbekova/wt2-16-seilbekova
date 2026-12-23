'use strict';

// Service = business rules. It uses the repository, but knows nothing about
// req, res or status codes in responses. It throws HttpError, and the error
// handler turns it into a page or JSON.

const repo = require('../models/tracks.repository');
const { HttpError } = require('../lib/http-error');

const GENRES = ['pop', 'rock', 'hip-hop', 'electronic', 'jazz', 'classical', 'folk', 'other'];
const SORT_FIELDS = ['title', 'artist', 'releaseYear', 'durationSec', 'createdAt'];

// ---- Business rule ----------------------------------------------------------
// The same song (title + artist, case-insensitive) cannot be added twice -> 409.
function sameSong(a, b) {
  return a.title.trim().toLowerCase() === b.title.trim().toLowerCase()
    && a.artist.trim().toLowerCase() === b.artist.trim().toLowerCase();
}

async function assertUnique(data, exceptId) {
  const tracks = await repo.findAll();
  const duplicate = tracks.find((t) => t.id !== exceptId && sameSong(t, data));
  if (duplicate) {
    throw new HttpError(409, `The track "${data.title}" by ${data.artist} is already in the library`);
  }
}

// ---- Reading ----------------------------------------------------------------
// filters: { q, genre, sort, order } (already validated)
async function list({ q, genre, sort = 'createdAt', order = 'desc' } = {}) {
  let tracks = await repo.findAll();

  if (q) {
    const needle = q.toLowerCase();
    tracks = tracks.filter((t) => [t.title, t.artist, t.album]
      .some((field) => (field ?? '').toLowerCase().includes(needle)));
  }
  if (genre) {
    tracks = tracks.filter((t) => t.genre === genre);
  }

  const direction = order === 'asc' ? 1 : -1;
  tracks.sort((a, b) => {
    const x = a[sort];
    const y = b[sort];
    if (typeof x === 'number' && typeof y === 'number') return (x - y) * direction;
    return String(x).localeCompare(String(y)) * direction;
  });
  return tracks;
}

// Bonus: pagination. Returns one page and the numbers the view needs.
function paginate(items, page = 1, limit = 5) {
  const pages = Math.max(1, Math.ceil(items.length / limit));
  const current = Math.min(page, pages);
  const start = (current - 1) * limit;
  return { items: items.slice(start, start + limit), page: current, pages, total: items.length, limit };
}

function getById(id) {
  return repo.findById(id);
}

// ---- Writing ----------------------------------------------------------------
async function create(data) {
  await assertUnique(data);
  return repo.create(data);
}

async function update(id, data) {
  await assertUnique(data, id);
  return repo.update(id, data);
}

function remove(id) {
  return repo.remove(id);
}

module.exports = { GENRES, SORT_FIELDS, list, paginate, getById, create, update, remove };