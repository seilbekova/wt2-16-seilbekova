'use strict';

// validate(schema, source) — a middleware FACTORY: it returns a middleware.
// schema example: { title: { type: 'string', required: true, min: 1, max: 200 } }
// Types: string, number, integer, date, enum. Rules: required, min, max.
// It checks every field, collects ALL errors and calls next(err) with a 400.
// Clean values (trimmed strings, real numbers) are saved in req.validated.

const { HttpError } = require('../lib/http-error');

const INTEGER = /^-?\d+$/;
const NUMBER = /^-?\d+(\.\d+)?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function checkField(name, rule, raw) {
  const label = rule.label ?? name;
  const text = typeof raw === 'string' ? raw.trim() : raw;

  // Empty value: an error only if the field is required.
  if (text === undefined || text === null || text === '') {
    return rule.required ? { error: `${label} is required` } : { value: undefined };
  }

  switch (rule.type) {
    case 'string': {
      const value = String(text);
      if (rule.min !== undefined && value.length < rule.min) return { error: `${label} must be at least ${rule.min} characters` };
      if (rule.max !== undefined && value.length > rule.max) return { error: `${label} must be at most ${rule.max} characters` };
      return { value };
    }
    case 'integer':
    case 'number': {
      const pattern = rule.type === 'integer' ? INTEGER : NUMBER;
      if (!pattern.test(String(text))) return { error: `${label} must be a ${rule.type === 'integer' ? 'whole number' : 'number'}` };
      const value = Number(text);
      const max = typeof rule.max === 'function' ? rule.max() : rule.max;
      if (rule.min !== undefined && value < rule.min) return { error: `${label} must be at least ${rule.min}` };
      if (max !== undefined && value > max) return { error: `${label} must be at most ${max}` };
      return { value };
    }
    case 'date': {
      const value = String(text);
      if (!DATE.test(value) || Number.isNaN(Date.parse(value))) return { error: `${label} must be a date (YYYY-MM-DD)` };
      if (rule.min !== undefined && value < rule.min) return { error: `${label} must be on or after ${rule.min}` };
      if (rule.max !== undefined && value > rule.max) return { error: `${label} must be on or before ${rule.max}` };
      return { value };
    }
    case 'enum': {
      const value = String(text);
      if (!rule.values.includes(value)) return { error: `${label} must be one of: ${rule.values.join(', ')}` };
      return { value };
    }
    default:
      throw new Error(`Unknown type in schema: ${rule.type}`);
  }
}

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const raw = req[source] ?? {};
    const values = {};
    const errors = {};

    for (const [name, rule] of Object.entries(schema)) {
      const result = checkField(name, rule, raw[name]);
      if (result.error) errors[name] = result.error;
      else if (result.value !== undefined) values[name] = result.value;
    }

    if (Object.keys(errors).length > 0) {
      next(new HttpError(400, 'Validation failed', errors));
      return;
    }
    req.validated = values;
    next();
  };
}

module.exports = { validate, checkField };