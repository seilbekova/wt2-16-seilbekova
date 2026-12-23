'use strict';

// Runs only when no route answered: unknown URL -> 404.
const { HttpError } = require('../lib/http-error');

function notFound(req, res, next) {
  next(new HttpError(404, `Page ${req.originalUrl} not found`));
}

module.exports = notFound;