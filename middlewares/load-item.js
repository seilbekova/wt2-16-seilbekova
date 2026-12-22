'use strict';

// loadItem: used on every /:id route. Finds the track once and puts it
// in res.locals.item (views see it as `item`). Missing track -> 404.
const tracksService = require('../services/tracks.service');
const { HttpError } = require('../lib/http-error');

async function loadItem(req, res, next) {
  const track = await tracksService.getById(req.params.id);
  if (!track) {
    throw new HttpError(404, `Track ${req.params.id} not found`);
  }
  res.locals.item = track;
  next();
}

module.exports = loadItem;