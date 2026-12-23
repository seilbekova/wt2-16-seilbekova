'use strict';

// One error class for every HTTP error in the app.
// status  -> the HTTP status code (400, 404, 409, ...)
// errors  -> field messages, e.g. { title: 'Title is required' } (only for 400)
class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.errors = errors;
  }
}

module.exports = { HttpError };