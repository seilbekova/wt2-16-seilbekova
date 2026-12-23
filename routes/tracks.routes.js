'use strict';

// Mounted in app.js at /tracks, so '/' here means /tracks.
// Only routing: which middleware and which controller function, in which order.

const { Router } = require('express');
const tracks = require('../controllers/tracks.controller');
const { validate } = require('../middlewares/validate');
const loadItem = require('../middlewares/load-item');
const { trackSchema, listQuerySchema } = require('../schemas/tracks.schema');

const router = Router();

// Tells the error handler which form to show again on 400 / 409.
function useForm(req, res, next) {
  res.locals.formView = 'tracks/form';
  next();
}

router.get('/', validate(listQuerySchema, 'query'), tracks.listPage);
router.get('/new', tracks.newPage); // BEFORE '/:id', or "new" would be taken as an id
router.post('/', useForm, validate(trackSchema), tracks.create);

router.get('/:id', loadItem, tracks.showPage);
router.get('/:id/edit', loadItem, tracks.editPage);
router.post('/:id', loadItem, useForm, validate(trackSchema), tracks.update);
router.post('/:id/delete', loadItem, tracks.remove);

module.exports = router;