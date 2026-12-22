'use strict';

const { Router } = require('express');
const pages = require('../controllers/pages.controller');

const router = Router();

router.get('/', pages.home);
router.get('/about', pages.about);

module.exports = router;