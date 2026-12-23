'use strict';

// The ONE error handler. Express knows it is an error handler because it has
// FOUR parameters. It must be registered after all routes.
//
// - 400 / 409 on a form route (res.locals.formView is set) -> the same form again,
//   with the entered values and the error messages.
// - /api/... -> JSON { error, message, details? }
// - anything else -> the error page.
// - 500 -> the full stack goes to the log, the user sees a generic message.

const ERROR_NAMES = { 400: 'ValidationError', 404: 'NotFound', 409: 'Conflict', 500: 'InternalServerError' };

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  const message = status === 500 ? 'Something went wrong on the server. Please try again later.' : err.message;

  if (status === 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}\n${err.stack}`);
  }

  if (req.originalUrl.startsWith('/api/')) {
    const body = { error: ERROR_NAMES[status] ?? 'Error', message };
    if (err.errors) body.details = err.errors;
    res.status(status).json(body);
    return;
  }

  if ((status === 400 || status === 409) && res.locals.formView) {
    res.status(status).render(res.locals.formView, {
      values: req.body ?? {},
      errors: err.errors ?? {},
      formError: status === 409 ? message : null,
    });
    return;
  }

  res.status(status).render('error', { status, message, errors: err.errors ?? {} });
}

module.exports = errorHandler;