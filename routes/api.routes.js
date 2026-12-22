'use strict';

// Read-only JSON endpoints, mounted at /api. Same controllers and service as the pages.

const { Router } = require('express');
const tracks = require('../controllers/tracks.controller');
const calculator = require('../controllers/calculator.controller');
const { validate } = require('../middlewares/validate');
const loadItem = require('../middlewares/load-item');
const { listQuerySchema } = require('../schemas/tracks.schema');

const router = Router();

router.get('/tracks', validate(listQuerySchema, 'query'), tracks.listJson);
router.get('/tracks/:id', loadItem, tracks.showJson);
router.get('/calculate', calculator.json);

module.exports = router;