# WT2 · Variant 16: Music Library and Playlists

Student: **Aruna Seilbekova** · Student ID: **251503**

## A2 — Express Architecture

The project now runs on **Express 5** with **EJS** views and the **MVC** pattern.
The main resource is **Track**: you can list, search, filter, sort, create, view, edit and delete tracks.
Data is stored in `data/tracks.json`. The A1 tempo calculator is still here at `/calculator`.

### Run

```bash
npm install
npm test      # 35 tests: A1 calculator + validation, A2 API, forms and validator
npm start     # http://localhost:3000
npm run dev   # restarts on file changes
```

### Track fields

| Field | Rule |
|---|---|
| title | text, required, 1–200 |
| artist | text, required, 1–100 |
| album | text, optional, up to 200 |
| durationSec | whole number, required, 1–3600 |
| genre | required: pop, rock, hip-hop, electronic, jazz, classical, folk, other |
| bpm | whole number, optional, 40–240 |
| releaseYear | whole number, required, 1900 – current year |
| id, createdAt, updatedAt | set by the server |

`data/tracks.json` has 10 seed tracks; one of them contains my name and student ID.

### Pages

| Method | Path | Purpose | Success | Errors |
|---|---|---|---|---|
| GET | `/` | Home | 200 | — |
| GET | `/tracks` | List with `q`, `genre`, `sort`, `order`, `page`, `limit` | 200 | 400 invalid query |
| GET | `/tracks/new` | Empty form | 200 | — |
| POST | `/tracks` | Create | 303 → `/tracks/:id?msg=created` | 400 form with errors, 409 duplicate |
| GET | `/tracks/:id` | Details | 200 | 404 |
| GET | `/tracks/:id/edit` | Filled form | 200 | 404 |
| POST | `/tracks/:id` | Update | 303 → `/tracks/:id?msg=updated` | 400, 404, 409 |
| POST | `/tracks/:id/delete` | Delete (after `confirm()`) | 303 → `/tracks?msg=deleted` | 404 |
| GET | `/calculator` | A1 calculator | 200 | 400 |
| GET | `/about` | Student info | 200 | — |

### JSON endpoints

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/api/tracks` | 200, array; same `q`, `genre`, `sort`, `order` | 400 |
| GET | `/api/tracks/:id` | 200, object | 404 `{ "error": "NotFound", "message": "…" }` |
| GET | `/api/calculate` | 200, A1 result | 400 |

Sort fields: `title`, `artist`, `releaseYear`, `durationSec`, `createdAt`; order: `asc` or `desc`. Anything else → 400.

### Business rule

**The same song cannot be added twice.** If a track with the same title and artist
(case-insensitive) already exists, create and update return **409 Conflict** and the form shows
the message. The rule lives in `services/tracks.service.js` (`assertUnique`).

### Structure

```
app.js / server.js        app setup (exported) / only listen()
routes/                   pages, tracks, api, calculator routers
controllers/              tracks, calculator, pages: req/res -> service -> render/json/redirect
services/tracks.service   search, filter, sort, pagination, unique rule (no req/res)
models/tracks.repository  data/tracks.json with fs/promises and a write queue
middlewares/              logger, validate(schema), load-item, not-found, error-handler
schemas/                  trackSchema (create + update), listQuerySchema
views/                    partials/header, partials/footer, tracks/list|show|form, calculator, error
lib/                      calculator.js and validate.js from A1 (unchanged), http-error, student
```

Middleware order in `app.js`: parsers and static → logger → routes → not found → error handler.

### Screenshots

| List with filter | Form with errors |
|---|---|
| ![List](docs/a2/01-list.png) | ![Form](docs/a2/02-form-errors.png) |

| Track page | 404 | Script test |
|---|---|---|
| ![Show](docs/a2/03-show.png) | ![404](docs/a2/04-not-found.png) | ![XSS](docs/a2/05-script-test.png) |

Bonus: pagination (`?page=&limit=`, Previous/Next keep filters) and Supertest tests.