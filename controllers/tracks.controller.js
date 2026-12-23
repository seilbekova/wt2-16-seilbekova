'use strict';

// Controller = the bridge between HTTP and the service.
// It reads req (params, validated query/body), calls the service and answers
// with res.render / res.redirect / res.json. No fs, no file paths.
// Errors are thrown and Express 5 sends them to the error handler.

const tracksService = require('../services/tracks.service');

const MESSAGES = { created: 'Track created', updated: 'Track updated', deleted: 'Track deleted' };

// ---- HTML pages -------------------------------------------------------------
async function listPage(req, res) {
  const filters = req.validated; // q, genre, sort, order, page, limit
  const all = await tracksService.list(filters);
  const pageData = tracksService.paginate(all, filters.page ?? 1, filters.limit ?? 5);
  res.render('tracks/list', {
    ...pageData,
    filters,
    message: MESSAGES[req.query.msg] ?? null,
  });
}

function newPage(req, res) {
  res.render('tracks/form', { values: {}, errors: {}, formError: null });
}

function showPage(req, res) {
  // res.locals.item was set by loadItem
  res.render('tracks/show', { message: MESSAGES[req.query.msg] ?? null });
}

function editPage(req, res) {
  res.render('tracks/form', { values: res.locals.item, errors: {}, formError: null });
}

async function create(req, res) {
  const track = await tracksService.create(req.validated);
  res.redirect(303, `/tracks/${track.id}?msg=created`); // Post/Redirect/Get
}

async function update(req, res) {
  await tracksService.update(res.locals.item.id, req.validated);
  res.redirect(303, `/tracks/${res.locals.item.id}?msg=updated`);
}

async function remove(req, res) {
  await tracksService.remove(res.locals.item.id);
  res.redirect(303, '/tracks?msg=deleted');
}

// ---- JSON (same service, only the response format differs) ------------------
async function listJson(req, res) {
  res.json(await tracksService.list(req.validated));
}

function showJson(req, res) {
  res.json(res.locals.item);
}

module.exports = { listPage, newPage, showPage, editPage, create, update, remove, listJson, showJson };