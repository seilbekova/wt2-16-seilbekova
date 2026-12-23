'use strict';

// Own logger: method, URL, status and time in ms, written when the response ends.
function logger(req, res, next) {
  if (process.env.LOG_REQUESTS === 'off') return next(); // quiet tests
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`);
  });
  next();
}

module.exports = logger;