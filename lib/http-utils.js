'use strict';

const MAX_BODY_BYTES = 10 * 1024; // 10 KB

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendHtml(res, status, html, headers = {}) {
  const body = Buffer.from(html, 'utf8');
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': body.length,
    ...headers,
  });
  res.end(body);
}

function sendJson(res, status, data, headers = {}) {
  const body = Buffer.from(JSON.stringify(data, null, 2), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    ...headers,
  });
  res.end(body);
}

function sendText(res, status, text, contentType, headers = {}) {
  const body = Buffer.from(text, 'utf8');
  res.writeHead(status, { 'Content-Type': contentType, 'Content-Length': body.length, ...headers });
  res.end(body);
}

function sendEmpty(res, status, headers = {}) {
  res.writeHead(status, headers);
  res.end();
}

/**
 * Reads the request body as a stream (chunk by chunk) and counts the bytes.
 * Rejects with HttpError(413) as soon as the body is larger than maxBytes.
 */
function readBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    // Fast check: the client already told us the size.
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > maxBytes) {
      req.resume(); // throw the data away, do not keep it in memory
      reject(new HttpError(413, 'Payload Too Large'));
      return;
    }

    const chunks = [];
    let received = 0;
    let tooLarge = false;

    req.on('data', (chunk) => {
      if (tooLarge) return; // keep draining, but do not store
      received += chunk.length;
      if (received > maxBytes) {
        tooLarge = true;
        chunks.length = 0;
        reject(new HttpError(413, 'Payload Too Large'));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (!tooLarge) resolve(Buffer.concat(chunks).toString('utf8'));
    });

    req.on('error', reject);
  });
}

// "a=1&b=2" -> { a: '1', b: '2' }. Works for a query string and a form body.
function parseQuery(text) {
  const params = new URLSearchParams(text);
  const result = {};
  for (const [key, value] of params) {
    if (!Object.hasOwn(result, key)) result[key] = value; // first value wins
  }
  return result;
}

// Escape user text before it goes into HTML (stops XSS like <script>).
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

module.exports = {
  HttpError,
  MAX_BODY_BYTES,
  sendHtml,
  sendJson,
  sendText,
  sendEmpty,
  readBody,
  parseQuery,
  escapeHtml,
};