'use strict';

// app.js builds and configures the app and exports it.
// It does NOT call listen(): tests import the app without opening a port.

const path = require('node:path');
const express = require('express');

const logger = require('./middlewares/logger');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');
const pagesRoutes = require('./routes/pages.routes');
const tracksRoutes = require('./routes/tracks.routes');
const apiRoutes = require('./routes/api.routes');
const calculatorRoutes = require('./routes/calculator.routes');
const student = require('./lib/student');
const { GENRES } = require('./services/tracks.service');

const app = express();

// Views: EJS templates in /views
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Values every view can use
app.locals.student = student;
app.locals.genres = GENRES;
app.locals.mmss = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

// 1. Parsers and static files
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// 2. Logger
app.use(logger);

// 3. Routes, each router with its prefix
app.use('/', pagesRoutes);
app.use('/tracks', tracksRoutes);
app.use('/api', apiRoutes);
app.use('/calculator', calculatorRoutes);

// 4. Nothing matched -> 404
app.use(notFound);

// 5. One error handler, always last
app.use(errorHandler);

module.exports = app;