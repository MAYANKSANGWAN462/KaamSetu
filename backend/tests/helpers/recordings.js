/**
 * Recorded answers. `RECORD=1 npm test` writes them; a normal run compares.
 * They were first recorded before the move to PostgreSQL, so they prove that the
 * answers of the API stayed the same.
 *
 * IDs, times and tokens differ on every run, so they are replaced first.
 */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');

const RECORD = process.env.RECORD === '1';
const ID = /\b(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{24})\b/g;
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
const TOKEN = /^eyJ[\w-]+\.[\w-]+\.[\w-]+$/;
// Different on every run, and checked with real numbers in the search tests.
const CHANGING = new Set(['distanceKm', 'smartScore']);
// `__v` was internal to the old database. `stack` is only for developers.
const LEFT_OUT = new Set(['__v', 'stack']);

function tidy(value, tag) {
  const ids = new Map();
  const idName = (id) => {
    if (!ids.has(id)) ids.set(id, `<id ${ids.size + 1}>`);
    return ids.get(id);
  };
  const walk = (v, key) => {
    if (typeof v === 'number' && CHANGING.has(key)) return '<number>';
    if (typeof v === 'string') {
      if (TIME.test(v)) return '<time>';
      if (TOKEN.test(v)) return '<token>';
      return v
        .replaceAll(tag, 'TAG')
        .replace(/order_fake_\d+_\d+/g, '<order>')
        // An underscore joins two IDs in a chat ID, and counts as a letter for \b.
        .split('_')
        .map((part) => part.replace(ID, idName))
        .join('_');
    }
    if (Array.isArray(v)) return v.map((item) => walk(item));
    if (v && typeof v === 'object') {
      const out = {};
      for (const k of Object.keys(v).sort()) if (!LEFT_OUT.has(k)) out[k] = walk(v[k], k);
      return out;
    }
    return v;
  };
  return walk(value);
}

function openRecordings(name) {
  const file = path.join(__dirname, '../recordings', `${name}.json`);
  const saved = !RECORD && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const fresh = {};
  return {
    check(title, response, tag) {
      const answer = tidy({ status: response.status, body: response.body }, tag);
      assert.ok(!(title in fresh), `"${title}" is recorded twice`);
      fresh[title] = answer;
      if (RECORD) return;
      assert.ok(title in saved, `No recording called "${title}"`);
      assert.deepEqual(answer, saved[title], `"${title}" differs from the recording`);
    },
    save() {
      if (RECORD && Object.keys(fresh).length) fs.writeFileSync(file, `${JSON.stringify(fresh, null, 2)}\n`);
    }
  };
}

module.exports = { openRecordings };
