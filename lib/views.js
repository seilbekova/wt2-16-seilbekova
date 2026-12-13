'use strict';

// HTML rendering. Every value that came from a user goes through escapeHtml().

const fs = require('node:fs/promises');
const path = require('node:path');
const { escapeHtml } = require('./http-utils');
const student = require('./student');

const FORM_TEMPLATE = path.join(__dirname, '..', 'public', 'index.html');

function footerText() {
  return `${escapeHtml(student.fullName)} · Student ID ${escapeHtml(student.studentId)} · ` +
    `WT2 A1 · Variant ${student.variant}: ${escapeHtml(student.domain)}`;
}

function layout(title, content) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} · Variant 16</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header class="site-header">
    <a class="brand" href="/">♪ Tempo &amp; Delay</a>
    <nav><a href="/">Calculator</a> <a href="/api/history">History (JSON)</a> <a href="/about">About</a></nav>
  </header>
  <main class="container">
${content}
  </main>
  <footer class="site-footer">${footerText()}</footer>
</body>
</html>`;
}

// ---- Form page (GET / and 400 after POST /calculate) ------------------------
// public/index.html contains {{placeholders}}; they are filled here.
async function renderForm({ values = {}, errors = {} } = {}) {
  const template = await fs.readFile(FORM_TEMPLATE, 'utf8');
  const errorList = Object.values(errors);
  const signature = values.timeSignature ?? '4/4';

  const data = {
    errorSummary: errorList.length
      ? `<div class="alert" role="alert"><strong>Please fix ${errorList.length} error(s):</strong><ul>${
        errorList.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}</ul></div>`
      : '',
    bpm: escapeHtml(values.bpm ?? ''),
    bars: escapeHtml(values.bars ?? ''),
    bpmError: escapeHtml(errors.bpm ?? ''),
    barsError: escapeHtml(errors.bars ?? ''),
    timeSignatureError: escapeHtml(errors.timeSignature ?? ''),
    bpmClass: errors.bpm ? 'has-error' : '',
    barsClass: errors.bars ? 'has-error' : '',
    timeSignatureClass: errors.timeSignature ? 'has-error' : '',
    sel_4_4: signature === '4/4' ? 'selected' : '',
    sel_3_4: signature === '3/4' ? 'selected' : '',
    sel_6_8: signature === '6/8' ? 'selected' : '',
    footer: footerText(),
  };

  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => (key in data ? data[key] : match));
}

// ---- Result page ------------------------------------------------------------
// short = true shows "Moderate" instead of "Moderate (Andante / Moderato)"
function categoryBadge(category, short = false) {
  const text = short ? category.label.split(' (')[0] : category.label;
  return `<span class="badge badge-${escapeHtml(category.code)}">${escapeHtml(text)}</span>`;
}

function historyList(records) {
  if (records.length === 0) return '<p>No calculations yet.</p>';
  const rows = records.map((r) => `
      <tr>
        <td>${escapeHtml(new Date(r.createdAt).toLocaleString('en-GB', { timeZone: 'Asia/Almaty' }))}</td>
        <td>${escapeHtml(r.input.bpm)}</td>
        <td>${escapeHtml(r.input.timeSignature)}</td>
        <td>${escapeHtml(r.input.bars)}</td>
        <td>${escapeHtml(r.result.msPerBeat)}</td>
        <td>${escapeHtml(r.result.totalLengthFormatted)}</td>
        <td>${r.result.category ? categoryBadge(r.result.category, true) : ''}</td>
      </tr>`).join('');
  return `
    <div class="table-wrap"><table>
      <thead><tr><th>Time (Almaty)</th><th>BPM</th><th>Sig.</th><th>Bars</th><th>ms / beat</th><th>Total</th><th>Tempo</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
}

function renderResult(record, lastTen) {
  const { input, result } = record;
  const d = result.delaysMs;
  const content = `
    <h1>Result</h1>
    <section class="card">
      <h2>Your input</h2>
      <dl class="pairs">
        <dt>Tempo</dt><dd>${escapeHtml(input.bpm)} BPM</dd>
        <dt>Time signature</dt><dd>${escapeHtml(input.timeSignature)}</dd>
        <dt>Bars</dt><dd>${escapeHtml(input.bars)}</dd>
      </dl>
    </section>

    <section class="card">
      <h2>Tempo category</h2>
      <p>${categoryBadge(result.category)}</p>

      <h2>Beat and delay times</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Note</th><th>Delay, ms</th></tr></thead>
        <tbody>
          <tr><td>1 beat (1/4 note)</td><td><strong>${result.msPerBeat}</strong></td></tr>
          <tr><td>1/4</td><td>${d.quarter}</td></tr>
          <tr><td>1/8</td><td>${d.eighth}</td></tr>
          <tr><td>1/16</td><td>${d.sixteenth}</td></tr>
          <tr><td>Dotted 1/8</td><td>${d.dottedEighth}</td></tr>
        </tbody>
      </table></div>

      <h2>Length</h2>
      <dl class="pairs">
        <dt>Quarter notes per bar</dt><dd>${result.quarterNotesPerBar}</dd>
        <dt>One bar</dt><dd>${result.barLengthSec} s</dd>
        <dt>All ${escapeHtml(input.bars)} bars</dt><dd>${result.totalLengthSec} s (${escapeHtml(result.totalLengthFormatted)})</dd>
      </dl>
    </section>

    <p class="actions">
      <a class="button" href="/">Calculate again</a>
      <a class="button secondary" href="#history">Last 10 calculations</a>
    </p>

    <section class="card" id="history">
      <h2>Last 10 calculations</h2>
      ${historyList(lastTen)}
    </section>`;
  return layout('Result', content);
}

// ---- Other pages -------------------------------------------------------------
function renderAbout() {
  return layout('About', `
    <h1>About</h1>
    <section class="card">
      <dl class="pairs">
        <dt>Student</dt><dd>${escapeHtml(student.fullName)}</dd>
        <dt>Student ID</dt><dd>${escapeHtml(student.studentId)}</dd>
        <dt>Variant</dt><dd>${student.variant}</dd>
        <dt>Domain</dt><dd>${escapeHtml(student.domain)}</dd>
        <dt>A1 calculator</dt><dd>${escapeHtml(student.calculator)}</dd>
        <dt>Course</dt><dd>WT (B) 1208, Assignment 1: Server-Side Programming Fundamentals with Node.js</dd>
      </dl>
    </section>`);
}

function renderError(status, title, message) {
  return layout(title, `
    <h1>${status} · ${escapeHtml(title)}</h1>
    <section class="card"><p>${escapeHtml(message)}</p>
    <p><a class="button" href="/">Back to the calculator</a></p></section>`);
}

module.exports = { renderForm, renderResult, renderAbout, renderError };