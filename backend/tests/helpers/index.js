/**
 * What every test file uses:
 *
 *   const t = useServer('jobs');
 *   const hirer = await t.person('hirer');
 *   const res = await t.call('POST', '/api/jobs', { as: hirer, body: {...} });
 */
const { after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, runScript, SECRETS } = require('./server');
const { openRecordings } = require('./recordings');
const database = require('./database');
const { ERRORS } = require('../../constants/errors');

const PASSWORD = 'Test-pass-2026';
// No answer may ever contain these: a hashed password, or a field that holds a secret.
const SECRET = /\$2[aby]\$\d\d\$|password_?hash|verification_?(token|expiry)|reset_?password_?(token|expiry)/i;
const random = (max) => Math.floor(Math.random() * max);

function useServer(name, options = {}) {
  const tag = `kst${Date.now().toString(36)}${random(1e6).toString(36)}`;
  const recordings = openRecordings(name);
  let server;
  let people = 0;

  // Node runs all "before" hooks of a file at once, so every call waits for this instead.
  const started = startServer(options).then((s) => { server = s; });
  started.catch(() => {});

  after(async () => {
    if (server) await server.stop();
    await database.removeTestPeople(tag);
    await database.close();
    recordings.save();
  });

  const t = { tag, PASSWORD, SECRETS, missingId: database.missingId, expireLinks: database.expireLinks };

  t.url = () => server.url;
  t.log = () => server.log();

  /** `as` is a person from t.person. Every call comes from its own address, so limits never interfere. */
  t.call = async (method, path, { as, token, body, headers = {}, form } = {}) => {
    await started;
    const login = token ?? as?.token;
    const res = await fetch(server.url + path, {
      method,
      headers: {
        'X-Forwarded-For': `10.${random(256)}.${random(256)}.${random(256)}`,
        ...(login ? { Authorization: `Bearer ${login}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers
      },
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined)
    });
    const text = await res.text();
    assert.doesNotMatch(text, SECRET, `${method} ${path} shows a password or link hash`);
    let parsed = text;
    try { parsed = JSON.parse(text); } catch { /* not JSON */ }
    // The website finds its own sentence with the code, so no refusal may come without one.
    if (res.status >= 400) assert.ok(ERRORS[parsed.code], `${method} ${path} has no known code: ${text}`);
    return { status: res.status, body: parsed, headers: res.headers };
  };

  /** Fails with the server's own message when the answer is not the expected one. */
  t.expect = (res, status, message) => {
    assert.equal(res.status, status, `Expected ${status}, got ${res.status}: ${JSON.stringify(res.body)}`);
    if (message !== undefined) assert.equal(res.body.message, message);
    if (status >= 400) assert.equal(res.body.success, false);
    return res.body;
  };

  t.recorded = (title, res) => recordings.check(title, res, tag);

  t.newEmail = (who = 'person') => {
    people += 1;
    return `${tag}-${who}-${people}@example.com`;
  };

  t.person = async (mode, extra = {}) => {
    const email = t.newEmail(mode || 'person');
    const res = await t.call('POST', '/api/auth/register', {
      body: { name: `Test ${mode || 'person'}`, email, password: PASSWORD, ...extra }
    });
    t.expect(res, 201);
    const person = { id: res.body.data._id, token: res.body.token, email };
    if (mode) t.expect(await t.call('PATCH', '/api/auth/mode', { as: person, body: { mode } }), 200);
    return person;
  };

  t.admin = async () => {
    const email = t.newEmail('admin');
    const made = await runScript('scripts/makeAdmin.js', [email, PASSWORD, 'Test Admin']);
    assert.equal(made.code, 0, made.output);
    const res = await t.call('POST', '/api/admin/login', { body: { email, password: PASSWORD } });
    t.expect(res, 200);
    return { id: res.body.data._id, token: res.body.token, email };
  };

  t.profile = async (worker, fields = {}) => {
    const res = await t.call('POST', '/api/workers/profile', {
      as: worker,
      body: {
        category: 'Mason',
        skills: ['bricks'],
        bio: 'Ten years of walls',
        wage: { amount: 700, unit: 'daily' },
        location: { address: 'Rohini, Delhi' },
        ...fields
      }
    });
    t.expect(res, 201);
    return res.body.data;
  };

  t.job = async (hirer, fields = {}) => {
    const res = await t.call('POST', '/api/jobs', {
      as: hirer,
      body: {
        title: 'Build a wall',
        description: 'A small garden wall',
        category: 'Mason',
        wage: { amount: 800, unit: 'daily' },
        location: { address: 'Rohini, Delhi' },
        ...fields
      }
    });
    t.expect(res, 201);
    return res.body.data;
  };

  t.apply = async (worker, job) => {
    const res = await t.call('POST', '/api/applications', { as: worker, body: { jobId: job._id } });
    t.expect(res, 201);
    return res.body.data;
  };

  t.answer = async (hirer, application, status) => {
    const res = await t.call('PUT', `/api/applications/${application._id}/status`, { as: hirer, body: { status } });
    return t.expect(res, 200);
  };

  t.setJob = async (hirer, job, status) => {
    const res = await t.call('PATCH', `/api/jobs/${job._id}/status`, { as: hirer, body: { status } });
    return t.expect(res, 200);
  };

  t.contact = async (hirer, worker) => {
    const res = await t.call('POST', '/api/applications/contact', { as: hirer, body: { workerId: worker.id } });
    assert.ok([200, 201].includes(res.status), JSON.stringify(res.body));
    return res.body.data;
  };

  /** A job with one accepted worker: "filled", or moved on to "in_progress" or "completed". */
  t.takenJob = async (hirer, worker, until = 'filled', fields = {}) => {
    const job = await t.job(hirer, fields);
    const application = await t.apply(worker, job);
    await t.answer(hirer, application, 'accepted');
    if (until !== 'filled') await t.setJob(hirer, job, 'in_progress');
    if (until === 'completed') await t.setJob(hirer, job, 'completed');
    return { job, application };
  };

  /** Waits for something the server tried to send: 'mail', 'pictureDeleted' or 'razorpayOrder'. */
  t.sent = async (type, matches = () => true) => {
    const giveUp = Date.now() + 5000;
    for (;;) {
      const found = server.sent.filter((m) => m.type === type && matches(m.data)).at(-1);
      if (found) return found.data;
      if (Date.now() > giveUp) throw new Error(`The server never sent a ${type}`);
      await new Promise((r) => setTimeout(r, 50));
    }
  };
  t.sentCount = (type) => server.sent.filter((m) => m.type === type).length;

  return t;
}

module.exports = { useServer, runScript, PASSWORD };
