'use strict';

// The A1 calculator, now behind Express. lib/calculator.js and lib/validate.js
// are the same files as in A1.

const { calculate, TIME_SIGNATURES } = require('../lib/calculator');
const { validateInput } = require('../lib/validate');
const { HttpError } = require('../lib/http-error');

// GET /calculator            -> empty form
// GET /calculator?bpm=...    -> result, or the form again with errors (400)
function page(req, res) {
  const signatures = Object.keys(TIME_SIGNATURES);
  if (Object.keys(req.query).length === 0) {
    res.render('calculator', { values: {}, errors: {}, result: null, signatures });
    return;
  }
  const check = validateInput(req.query);
  if (!check.ok) {
    res.status(400).render('calculator', { values: req.query, errors: check.errors, result: null, signatures });
    return;
  }
  res.render('calculator', { values: req.query, errors: {}, result: calculate(check.values), signatures });
}

// GET /api/calculate?bpm=120&timeSignature=4/4&bars=8
function json(req, res) {
  const check = validateInput(req.query);
  if (!check.ok) {
    throw new HttpError(400, 'Invalid calculator input', check.errors);
  }
  res.json({ input: check.values, result: calculate(check.values) });
}

module.exports = { page, json };