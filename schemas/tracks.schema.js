'use strict';

// Schemas for validate(). The same trackSchema is used by create AND update.
// The limits match the HTML attributes in views/tracks/form.ejs.

const { GENRES, SORT_FIELDS } = require('../services/tracks.service');

const trackSchema = {
  title: { type: 'string', required: true, min: 1, max: 200, label: 'Title' },
  artist: { type: 'string', required: true, min: 1, max: 100, label: 'Artist' },
  album: { type: 'string', required: false, max: 200, label: 'Album' },
  durationSec: { type: 'integer', required: true, min: 1, max: 3600, label: 'Duration' },
  genre: { type: 'enum', required: true, values: GENRES, label: 'Genre' },
  bpm: { type: 'integer', required: false, min: 40, max: 240, label: 'BPM' },
  // max is a function, so it is always the current year
  releaseYear: { type: 'integer', required: true, min: 1900, max: () => new Date().getFullYear(), label: 'Release year' },
};

// Query string of the list page and of GET /api/tracks
const listQuerySchema = {
  q: { type: 'string', max: 100, label: 'Search' },
  genre: { type: 'enum', values: GENRES, label: 'Genre' },
  sort: { type: 'enum', values: SORT_FIELDS, label: 'Sort' },
  order: { type: 'enum', values: ['asc', 'desc'], label: 'Order' },
  page: { type: 'integer', min: 1, label: 'Page' },
  limit: { type: 'integer', min: 1, max: 50, label: 'Limit' },
};

module.exports = { trackSchema, listQuerySchema };