# WT2 · A1 — Variant 16: Music Library and Playlists

**Assignment 1: Server-Side Programming Fundamentals with Node.js**
Student: **Aruna Seilbekova** · Student ID: **251503**

A small web service on **plain Node.js** (built-in `http`, no Express, no runtime dependencies).
The user enters a tempo, a time signature and a number of bars. The server validates the data,
calculates beat length, delay times and bar lengths, saves the result to `data/history.json`
and returns an HTML page or JSON.

## A1 calculator: tempo and delay

| Input | Rule |
|---|---|
| `bpm` | whole number, 40–240 (beats per minute, one beat = one quarter note) |
| `timeSignature` | `4/4`, `3/4` or `6/8` |
| `bars` | whole number, 1–1000 |

| Output | Formula |
|---|---|
| ms per beat | `60000 / bpm` |
| delay 1/4 | `= ms per beat` |
| delay 1/8 | `ms per beat / 2` |
| delay 1/16 | `ms per beat / 4` |
| delay dotted 1/8 | `(ms per beat / 2) × 1.5` |
| quarter notes per bar | `beats × 4 / noteValue` → 4/4 = 4, 3/4 = 3, 6/8 = 3 |
| bar length, s | `quarter notes per bar × ms per beat / 1000` |
| total length, s | `bar length × bars` (also shown as `m:ss.s`) |
| tempo category | slow 40–75 · moderate 76–119 · fast 120–167 · very fast 168–240 |

Example: 120 BPM, 4/4, 8 bars → 500 ms per beat; delays 500 / 250 / 125 / 375 ms; one bar 2 s; total 16 s; *fast*.

Milliseconds are rounded to 2 decimals and seconds to 2–3 decimals, **only in the final result**.
Intermediate values are not rounded (90 BPM, 3/4: bar = 3 × 666.666… = 2000 ms, not 3 × 666.67 = 2000.01).

## Install and run

Requirements: Node.js 22 or newer (developed on Node.js 26), npm.

```bash
git clone https://github.com/seilbekova/wt2-16-seilbekova.git
cd wt2-16-seilbekova
npm install        # no runtime dependencies, creates package-lock.json
npm test           # 33 tests with node:test
npm run seed       # optional: adds a seed record with the student's name and ID
npm start          # http://localhost:3000
npm run dev        # restarts the server when a file changes (node --watch)
```

Another port: `set PORT=4000 && npm start` (Windows cmd).

## Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port of the HTTP server |
| `HISTORY_FILE` | `data/history.json` | History file (the tests use a temporary file) |

See `.env.example`. A1 has no secrets.

## Endpoints

| Method | Path | Input | Success | Errors |
|---|---|---|---|---|
| GET | `/` | — | 200 HTML form | — |
| GET | `/style.css` | — | 200 `text/css` | — |
| POST | `/calculate` | form body `bpm`, `timeSignature`, `bars` (`application/x-www-form-urlencoded`) | 200 HTML result page + last 10 calculations | 400 HTML form with all errors and the entered values; 413 if body > 10 KB |
| GET | `/api/calculate` | the same fields in the query string | 200 JSON `{ input, result, calculatedAt }` | 400 `{ "error": "ValidationError", "details": { … } }` |
| GET | `/api/history` | `?limit=` 1–100, default 20 | 200 JSON array, newest first | 400 invalid limit |
| DELETE | `/api/history` | — | 204 empty body | — |
| GET | `/api/history.csv` | — | 200 `text/csv`, downloaded as `history.csv` (bonus) | — |
| GET | `/about` | — | 200 HTML: name, student ID, variant, domain | — |
| any | unknown path | — | — | 404 HTML (JSON for `/api/…`) |
| wrong method | known path | — | — | 405 with `Allow` header |
| any | any | — | — | 500 generic message if `history.json` is corrupted |

Example: `GET /api/calculate?bpm=120&timeSignature=4/4&bars=8`

```json
{
  "input": { "bpm": 120, "timeSignature": "4/4", "bars": 8 },
  "result": {
    "msPerBeat": 500,
    "delaysMs": { "quarter": 500, "eighth": 250, "sixteenth": 125, "dottedEighth": 375 },
    "quarterNotesPerBar": 4,
    "barLengthSec": 2,
    "totalLengthSec": 16,
    "totalLengthFormatted": "0:16.0",
    "category": { "code": "fast", "label": "Fast (Allegro)" }
  },
  "calculatedAt": "2026-12-13T14:15:00.000Z"
}
```

## Project structure

```
server.js              creates the server, route table, 404/405/500, request log
lib/calculator.js      pure function: input -> result (no I/O)
lib/validate.js        validation of raw input -> { ok, values, errors }
lib/storage.js         data/history.json with fs/promises and a promise queue
lib/http-utils.js      sendHtml, sendJson, readBody (stream, 10 KB limit), parseQuery, escapeHtml
lib/views.js           HTML pages (result, about, errors), fills the form template
lib/student.js         personal element: full name and student ID
public/index.html      form page (template with {{placeholders}})
public/style.css       styles, mobile first
scripts/seed.js        npm run seed
tests/                 calculator, validation and HTTP integration tests
data/history.json      created by the server, not committed
```

## Screenshots

| Form | Result |
|---|---|
| ![Form](docs/screenshots/01-form.png) | ![Result](docs/screenshots/02-result.png) |

| 400 validation (Postman, Preview) | Phone, 360 px |
|---|---|
| ![400](docs/screenshots/03-validation-400.png) | ![Mobile](docs/screenshots/04-mobile-360.png) |

Postman, `GET /api/calculate`:

![Postman](docs/screenshots/06-postman.png)

## Decisions

BPM always counts quarter notes, as in DAWs and delay pedals, so a 6/8 bar is 6 eighths = 3 quarter notes
and has the same length as a 3/4 bar at the same BPM. The variant card has no result categories, so I added
four tempo categories based on classical tempo markings; each has a colour and a text label. The calculator is a
pure function and the server checks every field before `Number()`, because `Number('')` is `0`. Writes to the
history go through a promise queue and a temporary file + rename, so concurrent requests do not lose records and
a crash does not leave a half-written file. Routing uses a `Map` of `"METHOD /path"` → handler, so 404 and 405
(with the `Allow` header) are handled in one place.