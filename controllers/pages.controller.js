'use strict';

// Static-like pages: home and about.
const tracksService = require('../services/tracks.service');

async function home(req, res) {
  const tracks = await tracksService.list({ sort: 'createdAt', order: 'desc' });
  res.render('index', { total: tracks.length, latest: tracks.slice(0, 3) });
}

function about(req, res) {
  res.render('about');
}

module.exports = { home, about };