'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const { calculate } = require('./lib/calculator');
const { validateInput } = require('./lib/validate');
const storage = require('./lib/storage');
const views = require('./lib/views');
const {
  HttpError, sendHtml, sendJson, sendText, sendEmpty, readBody, parseQuery,
} = require('./lib/http-utils');

const PORT = Number(process.env.PORT) || 3000;
const STYLE_FILE = path.join(__dirname, 'public', 'style.css');

// ============================================================================
// Handlers. Each one receives (req, res, url) and sends exactly one response.
// ============================================================================

async function showForm(req, res) {
  sendHtml(res, 200, await views.renderForm());
}

async function serveStyle(req, res) {
  const css = await fs.readFile(STYLE_FILE, 'utf8');
  sendText(res, 200, css, 'text/css; charset=utf-8');
}

// POST /calculate — the HTML form sends application/x-www-form-urlencoded
async function calculateFromForm(req, res) {
  let raw;
  try {
    const body = await readBody(req); // read as a stream, max 10 KB
    raw = parseQuery(body);
  } catch (err) {
    if (err instanceof HttpError && err.status === 413) {
      // Connection: close — we stopped reading, so the socket cannot be reused.
      sendHtml(res, 413, views.renderError(413, 'Payload Too Large',
        'The form data is larger than 10 KB.'), { Connection: 'close' });
      return;
    }
    throw err;
  }

  const check = validateInput(raw);
  if (!check.ok) {
    // 400 + the same form with the entered values and all error messages
    const html = await views.renderForm({ values: raw, errors: check.errors });
    sendHtml(res, 400, html);
    return;
  }

  const result = calculate(check.values);
  const record = await storage.addRecord(check.values, result);
  const lastTen = await storage.getHistory(10);
  sendHtml(res, 200, views.renderResult(record, lastTen));
}

// GET /api/calculate?bpm=120&timeSignature=4/4&bars=8
async function calculateApi(req, res, url) {
  const raw = parseQuery(url.search);
  const check = validateInput(raw);
  if (!check.ok) {
    sendJson(res, 400, { error: 'ValidationError', details: check.errors });
    return;
  }

  const result = calculate(check.values);
  const record = await storage.addRecord(check.values, result);
  sendJson(res, 200, { input: record.input, result: record.result, calculatedAt: record.createdAt });
}

// ?limit= must be a whole number 1–100; default 20
function parseLimit(url) {
  if (!url.searchParams.has('limit')) return { value: 20 };
  const text = url.searchParams.get('limit').trim();
  if (!/^\d+$/.test(text) || Number(text) < 1 || Number(text) > 100) {
    return { error: 'limit must be a whole number between 1 and 100' };
  }
  return { value: Number(text) };
}

async function getHistoryApi(req, res, url) {
  const limit = parseLimit(url);
  if (limit.error) {
    sendJson(res, 400, { error: 'ValidationError', details: { limit: limit.error } });
    return;
  }
  sendJson(res, 200, await storage.getHistory(limit.value));
}

async function deleteHistoryApi(req, res) {
  await storage.clearHistory();
  sendEmpty(res, 204);
}

// Bonus: GET /api/history.csv
function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

async function getHistoryCsv(req, res) {
  const records = await storage.getHistory();
  const header = ['id', 'createdAt', 'bpm', 'timeSignature', 'bars', 'msPerBeat',
    'delayQuarterMs', 'delayEighthMs', 'delaySixteenthMs', 'delayDottedEighthMs',
    'barLengthSec', 'totalLengthSec', 'category'];
  const lines = records.map((r) => [
    r.id, r.createdAt, r.input.bpm, r.input.timeSignature, r.input.bars, r.result.msPerBeat,
    r.result.delaysMs?.quarter, r.result.delaysMs?.eighth, r.result.delaysMs?.sixteenth,
    r.result.delaysMs?.dottedEighth, r.result.barLengthSec, r.result.totalLengthSec,
    r.result.category?.code,
  ].map(csvCell).join(','));
  const csv = [header.join(','), ...lines].join('\r\n') + '\r\n';
  sendText(res, 200, csv, 'text/csv; charset=utf-8', {
    'Content-Disposition': 'attachment; filename="history.csv"',
  });
}

async function showAbout(req, res) {
  sendHtml(res, 200, views.renderAbout());
}

// ============================================================================
// Route table (bonus): "METHOD /path" -> handler. 404 and 405 in one place.
// ============================================================================
const routes = new Map([
  ['GET /', showForm],
  ['GET /style.css', serveStyle],
  ['POST /calculate', calculateFromForm],
  ['GET /api/calculate', calculateApi],
  ['GET /api/history', getHistoryApi],
  ['DELETE /api/history', deleteHistoryApi],
  ['GET /api/history.csv', getHistoryCsv],
  ['GET /about', showAbout],
]);

// Methods that exist for a path, e.g. '/api/history' -> ['GET', 'DELETE']
function allowedMethods(pathname) {
  const methods = [];
  for (const key of routes.keys()) {
    const [method, routePath] = key.split(' ');
    if (routePath === pathname) methods.push(method);
  }
  return methods;
}

function isApi(pathname) {
  return pathname.startsWith('/api/');
}

function sendNotFound(res, pathname) {
  if (isApi(pathname)) {
    sendJson(res, 404, { error: 'NotFound', message: `No route for ${pathname}` });
  } else {
    sendHtml(res, 404, views.renderError(404, 'Not Found', `The page ${pathname} does not exist.`));
  }
}

function sendMethodNotAllowed(res, pathname, method, allowed) {
  const headers = { Allow: allowed.join(', ') };
  const message = `Method ${method} is not allowed for ${pathname}. Allowed: ${allowed.join(', ')}`;
  if (isApi(pathname)) {
    sendJson(res, 405, { error: 'MethodNotAllowed', message }, headers);
  } else {
    sendHtml(res, 405, views.renderError(405, 'Method Not Allowed', message), headers);
  }
}

function sendServerError(res, pathname) {
  if (res.headersSent) { res.end(); return; } // never call writeHead twice
  const message = 'Something went wrong on the server. Please try again later.';
  if (isApi(pathname)) {
    sendJson(res, 500, { error: 'InternalServerError', message });
  } else {
    sendHtml(res, 500, views.renderError(500, 'Internal Server Error', message));
  }
}

// ============================================================================
// The server
// ============================================================================
async function handleRequest(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const { pathname } = url;

  try {
    const handler = routes.get(`${req.method} ${pathname}`);
    if (handler) {
      await handler(req, res, url);
      return;
    }

    const allowed = allowedMethods(pathname);
    if (allowed.length > 0) {
      req.resume(); // ignore a body we do not need
      sendMethodNotAllowed(res, pathname, req.method, allowed);
    } else {
      req.resume();
      sendNotFound(res, pathname);
    }
  } catch (err) {
    // Full details go to the log, a generic message goes to the client.
    console.error(`[error] ${req.method} ${pathname}:`, err);
    sendServerError(res, pathname);
  }
}

function logRequests(req, res) {
  if (process.env.LOG_REQUESTS === 'off') return; // used by the tests to keep output clean
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${res.statusCode} ${ms.toFixed(1)}ms`);
  });
}

function createServer() {
  return http.createServer((req, res) => {
    logRequests(req, res);
    handleRequest(req, res);
  });
}

// Start listening only when run directly (node server.js), not when the tests require it.
if (require.main === module) {
  createServer().listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}

module.exports = { createServer, routes };