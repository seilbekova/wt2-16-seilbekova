'use strict';

// Tests for the JSON endpoints, the form routes and the validator (bonus: Supertest).
// They use a copy of the seed data, so data/tracks.json is not changed.

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmpFile = path.join(os.tmpdir(), `tracks-test-${process.pid}.json`);
fs.copyFileSync(path.join(__dirname, '..', 'data', 'tracks.json'), tmpFile);
process.env.TRACKS_FILE = tmpFile;
process.env.LOG_REQUESTS = 'off';

const request = require('supertest');
const app = require('../app');
const { validate } = require('../middlewares/validate');

const SEED_ID = '5f3a0000-0000-4000-8000-000000000001'; // Bohemian Rhapsody

after(() => fs.rmSync(tmpFile, { force: true }));

test('GET /api/tracks returns a JSON array of at least 8 tracks', async () => {
  const res = await request(app).get('/api/tracks').expect(200).expect('Content-Type', /json/);
  assert.ok(Array.isArray(res.body));
  assert.ok(res.body.length >= 8);
});

test('GET /api/tracks filters by genre and sorts by title', async () => {
  const res = await request(app).get('/api/tracks?genre=rock&sort=title&order=asc').expect(200);
  assert.ok(res.body.every((t) => t.genre === 'rock'));
  const titles = res.body.map((t) => t.title);
  assert.deepEqual(titles, [...titles].sort((a, b) => a.localeCompare(b)));
});

test('GET /api/tracks?q= searches case-insensitively', async () => {
  const res = await request(app).get('/api/tracks?q=QUEEN').expect(200);
  assert.equal(res.body.length, 1);
  assert.equal(res.body[0].artist, 'Queen');
});

test('invalid sort or order returns 400 JSON', async () => {
  const res = await request(app).get('/api/tracks?sort=price').expect(400);
  assert.equal(res.body.error, 'ValidationError');
  await request(app).get('/api/tracks?order=up').expect(400);
});

test('GET /api/tracks/:id returns one track or 404 JSON', async () => {
  const ok = await request(app).get(`/api/tracks/${SEED_ID}`).expect(200);
  assert.equal(ok.body.title, 'Bohemian Rhapsody');
  const missing = await request(app).get('/api/tracks/does-not-exist').expect(404);
  assert.equal(missing.body.error, 'NotFound');
});

test('GET /api/calculate works as in A1', async () => {
  const res = await request(app).get('/api/calculate?bpm=120&timeSignature=4/4&bars=8').expect(200);
  assert.equal(res.body.result.msPerBeat, 500);
  await request(app).get('/api/calculate?bpm=1').expect(400);
});

test('POST /tracks creates a track and answers 303', async () => {
  const res = await request(app).post('/tracks').type('form')
    .send({ title: 'Yesterday', artist: 'The Beatles', durationSec: '125', genre: 'rock', releaseYear: '1965' })
    .expect(303);
  assert.match(res.headers.location, /^\/tracks\/[0-9a-f-]{36}\?msg=created$/);
});

test('POST /tracks with invalid fields shows the form again with 400', async () => {
  const res = await request(app).post('/tracks').type('form')
    .send({ title: '', artist: 'Someone', durationSec: '0', genre: 'metal', releaseYear: '1965' })
    .expect(400);
  assert.match(res.text, /Title is required/);
  assert.match(res.text, /value="Someone"/);
});

test('business rule: the same title + artist returns 409', async () => {
  const res = await request(app).post('/tracks').type('form')
    .send({ title: 'bohemian rhapsody', artist: 'QUEEN', durationSec: '354', genre: 'rock', releaseYear: '1975' })
    .expect(409);
  assert.match(res.text, /already in the library/);
});

test('user input is escaped in HTML (<script> test)', async () => {
  const created = await request(app).post('/tracks').type('form')
    .send({ title: '<script>alert(1)</script>', artist: 'Tester', durationSec: '10', genre: 'other', releaseYear: '2020' })
    .expect(303);
  const page = await request(app).get(created.headers.location).expect(200);
  assert.ok(!page.text.includes('<script>alert(1)</script>'));
  assert.ok(page.text.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('validate() collects all errors and converts types', () => {
  const schema = {
    name: { type: 'string', required: true, min: 2 },
    age: { type: 'integer', min: 0, max: 120 },
    kind: { type: 'enum', values: ['a', 'b'] },
    day: { type: 'date' },
  };
  const run = (body) => {
    let error;
    const req = { body };
    validate(schema)(req, {}, (err) => { error = err; });
    return { error, values: req.validated };
  };
  const bad = run({ name: 'x', age: '1.5', kind: 'c', day: '2026-13-40' });
  assert.equal(bad.error.status, 400);
  assert.deepEqual(Object.keys(bad.error.errors).sort(), ['age', 'day', 'kind', 'name']);
  const good = run({ name: ' Ann ', age: '30', kind: 'a', day: '2026-12-18' });
  assert.equal(good.error, undefined);
  assert.deepEqual(good.values, { name: 'Ann', age: 30, kind: 'a', day: '2026-12-18' });
});

test('unknown pages return 404 HTML', async () => {
  const res = await request(app).get('/nope').expect(404);
  assert.match(res.headers['content-type'], /text\/html/);
});