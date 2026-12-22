'use strict';

const { Router } = require('express');
const calculator = require('../controllers/calculator.controller');

const router = Router();

router.get('/', calculator.page); // mounted at /calculator

module.exports = router;