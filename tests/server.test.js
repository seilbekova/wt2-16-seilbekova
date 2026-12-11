'use strict';

// Integration tests: start the real server on a free port and send HTTP requests.
// History goes to a temporary file, so data/history.json is not touched.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs/promises');

const tmpFile = path.join(os.tmpdir(), `wt2-a1-history-${process.pid}.json`);
process.env.HISTORY_FILE = tmpFile;
process.env.LOG_REQUESTS = 'off';

const { createServer } = require('../server');

let server;
let base;

before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(tmpFile, { force: true });
});

test('GET / returns the form as HTML', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^text\/html; charset=utf-8/);
  assert.match(await res.text(), /<form/);
});

test('GET /api/calculate returns 200 JSON', async () => {
  const res = await fetch(`${base}/api/calculate?bpm=120&timeSignature=4/4&bars=8`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.result.msPerBeat, 500);
  assert.ok(body.calculatedAt);
});

test('GET /api/calculate with bad input returns 400 with all errors', async () => {
  const res = await fetch(`${base}/api/calculate?bpm=&bars=0`);
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error, 'ValidationError');
  assert.deepEqual(Object.keys(body.details).sort(), ['bars', 'bpm', 'timeSignature']);
});

test('POST /calculate with invalid value keeps the entered values', async () => {
  const res = await fetch(`${base}/calculate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'bpm=999&timeSignature=3%2F4&bars=12',
  });
  assert.equal(res.status, 400);
  const html = await res.text();
  assert.match(html, /value="999"/);
  assert.match(html, /value="12"/);
  assert.match(html, /value="3\/4" selected/);
});

test('POST /calculate with a body over 10 KB returns 413', async () => {
  const res = await fetch(`${base}/calculate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `bpm=120&x=${'a'.repeat(11 * 1024)}`,
  });
  assert.equal(res.status, 413);
});

test('wrong method returns 405 with Allow header', async () => {
  const res = await fetch(`${base}/calculate`);
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'POST');
});

test('unknown paths return 404 (HTML or JSON)', async () => {
  const page = await fetch(`${base}/nope`);
  assert.equal(page.status, 404);
  assert.match(page.headers.get('content-type'), /text\/html/);
  const api = await fetch(`${base}/api/nope`);
  assert.equal(api.status, 404);
  assert.match(api.headers.get('content-type'), /application\/json/);
});

test('concurrent writes do not lose records', async () => {
  await fetch(`${base}/api/history`, { method: 'DELETE' });
  await Promise.all(Array.from({ length: 20 }, (_, i) =>
    fetch(`${base}/api/calculate?bpm=${60 + i}&timeSignature=4/4&bars=1`)));
  const res = await fetch(`${base}/api/history?limit=100`);
  assert.equal((await res.json()).length, 20);
});

test('GET /api/history validates limit; DELETE returns 204', async () => {
  assert.equal((await fetch(`${base}/api/history?limit=0`)).status, 400);
  assert.equal((await fetch(`${base}/api/history?limit=abc`)).status, 400);
  const del = await fetch(`${base}/api/history`, { method: 'DELETE' });
  assert.equal(del.status, 204);
  assert.equal(await del.text(), '');
});

test('corrupted history file gives 500 without a stack trace', async () => {
  await fs.writeFile(tmpFile, '{ not json');
  const res = await fetch(`${base}/api/history`);
  assert.equal(res.status, 500);
  const text = await res.text();
  assert.doesNotMatch(text, /at .*\.js/);
  await fs.rm(tmpFile, { force: true });
});