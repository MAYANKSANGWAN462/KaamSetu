/** Who may use which address: no login, wrong mode, not an admin. Also the health addresses. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('access');
const ID = () => t.missingId();

const LOGIN_ONLY = [
  ['GET', '/api/auth/me'],
  ['PUT', '/api/auth/profile'],
  ['PATCH', '/api/auth/mode'],
  ['PUT', '/api/auth/change-password'],
  ['GET', '/api/workers/profile/me'],
  ['GET', '/api/applications/check'],
  ['PUT', '/api/reviews/:id'],
  ['DELETE', '/api/reviews/:id'],
  ['POST', '/api/messages'],
  ['GET', '/api/messages/conversations'],
  ['GET', '/api/messages/unread/count'],
  ['GET', '/api/messages/:id'],
  ['DELETE', '/api/messages/:id'],
  ['GET', '/api/payments/mine'],
  ['GET', '/api/payments/application/:id']
];

const WORKER_ONLY = [
  ['POST', '/api/workers/profile'],
  ['PUT', '/api/workers/profile'],
  ['PATCH', '/api/workers/availability'],
  ['PUT', '/api/workers/availability'],
  ['POST', '/api/workers/portfolio'],
  ['DELETE', '/api/workers/portfolio'],
  ['GET', '/api/jobs/applications/my'],
  ['POST', '/api/applications'],
  ['GET', '/api/applications/mine'],
  ['PATCH', '/api/applications/:id/withdraw'],
  ['PUT', '/api/payments/:id/confirm']
];

const HIRER_ONLY = [
  ['GET', '/api/jobs/mine'],
  ['GET', '/api/jobs/my-jobs'],
  ['POST', '/api/jobs'],
  ['PATCH', '/api/jobs/:id/status'],
  ['PUT', '/api/jobs/:id'],
  ['DELETE', '/api/jobs/:id'],
  ['POST', '/api/applications/contact'],
  ['GET', '/api/applications/job/:id'],
  ['PUT', '/api/applications/:id'],
  ['PUT', '/api/applications/:id/status'],
  ['POST', '/api/reviews'],
  ['GET', '/api/payments/job/:id'],
  ['POST', '/api/payments'],
  ['POST', '/api/payments/create-order'],
  ['POST', '/api/payments/verify']
];

const ADMIN_ONLY = [
  ['GET', '/api/users'],
  ['GET', '/api/users/stats'],
  ['PUT', '/api/users/:id'],
  ['DELETE', '/api/users/:id'],
  ['GET', '/api/admin/stats'],
  ['GET', '/api/admin/users'],
  ['GET', '/api/admin/workers'],
  ['GET', '/api/admin/jobs'],
  ['GET', '/api/admin/applications'],
  ['GET', '/api/admin/conversations'],
  ['PATCH', '/api/admin/users/:id/status'],
  ['DELETE', '/api/admin/users/:id'],
  ['PATCH', '/api/admin/jobs/:id/status'],
  ['PATCH', '/api/admin/applications/:id/status']
];

const send = (method, path, options = {}) =>
  t.call(method, path.replace(':id', ID()), { ...(method === 'GET' ? {} : { body: {} }), ...options });

test('health addresses answer', async () => {
  t.recorded('GET /', await t.call('GET', '/'));
  t.recorded('GET /health', await t.call('GET', '/health'));
  t.recorded('GET /api/test', await t.call('GET', '/api/test'));
  t.recorded('unknown address', await t.call('GET', '/api/nothing-here'));
});

test('every protected address refuses a person who is not signed in', async () => {
  for (const [method, path] of [...LOGIN_ONLY, ...WORKER_ONLY, ...HIRER_ONLY, ...ADMIN_ONLY]) {
    const res = await send(method, path);
    assert.equal(res.status, 401, `${method} ${path}`);
    assert.equal(res.body.message, 'Not authorized, no token provided', `${method} ${path}`);
  }
});

test('mode-only addresses refuse the other mode', async () => {
  const hirer = await t.person('hirer');
  const worker = await t.person('worker');
  for (const [method, path] of WORKER_ONLY) {
    const res = await send(method, path, { as: hirer });
    assert.equal(res.status, 403, `${method} ${path}`);
    assert.equal(res.body.message, 'This action requires worker mode', `${method} ${path}`);
  }
  for (const [method, path] of HIRER_ONLY) {
    const res = await send(method, path, { as: worker });
    assert.equal(res.status, 403, `${method} ${path}`);
    assert.equal(res.body.message, 'This action requires hirer mode', `${method} ${path}`);
  }
});

test('admin addresses refuse everyone else', async () => {
  const hirer = await t.person('hirer');
  for (const [method, path] of ADMIN_ONLY) {
    const res = await send(method, path, { as: hirer });
    assert.equal(res.status, 403, `${method} ${path}`);
    assert.equal(res.body.message, "User role 'user' is not authorized to access this route");
  }
});
