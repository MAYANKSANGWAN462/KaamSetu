/** Sign-up, sign-in, Google, own details, mode and passwords. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('auth');

const register = (body) => t.call('POST', '/api/auth/register', { body });
const login = (email, password = t.PASSWORD) =>
  t.call('POST', '/api/auth/login', { body: { email, password } });
const google = (person) => `good.${Buffer.from(JSON.stringify(person)).toString('base64')}`;
const tokenIn = (mail) => decodeURIComponent(mail.text.match(/token=([^\s]+)/)[1]);

test('register: a new person gets an account and a login', async () => {
  const email = t.newEmail();
  const res = await register({
    name: '  Ramesh Kumar ',
    email: email.toUpperCase(),
    password: t.PASSWORD,
    phone: '9876501234',
    location: { city: 'Delhi', area: 'Rohini', lat: 28.7, lng: 77.1 }
  });
  t.expect(res, 201, 'Account created! You can now log in.');
  t.recorded('register', res);
  assert.equal(res.body.data.email, email);
  assert.match(res.headers.get('set-cookie'), /^kaamsetu_token=.+HttpOnly; SameSite=Lax/);

  t.expect(await register({ name: 'Other', email, password: t.PASSWORD }), 409, 'An account with this email already exists');
  t.expect(
    await register({ name: 'Other', email: t.newEmail(), phone: '9876501234', password: t.PASSWORD }),
    409,
    'An account with this email already exists'
  );
});

test('register: a place can be plain text', async () => {
  const res = await register({ name: 'Sunita', email: t.newEmail(), password: t.PASSWORD, location: ' Pune ' });
  t.expect(res, 201);
  t.recorded('register with a text place', res);
});

test('register: refusals', async () => {
  const good = { name: 'Ramesh', email: t.newEmail(), password: t.PASSWORD };
  t.expect(await register({ ...good, name: undefined }), 400, 'Name is required');
  t.expect(await register({ ...good, name: 'R' }), 400, 'Name must be at least 2 characters');
  t.expect(await register({ ...good, name: 'R'.repeat(81) }), 400, 'Name cannot exceed 80 characters');
  t.expect(await register({ ...good, email: 'not-an-email' }), 400, 'Please enter a valid email');
  t.expect(await register({ ...good, phone: '12345' }), 400, 'Phone must be exactly 10 digits');
  t.expect(await register({ ...good, password: '12345' }), 400, 'Password must be at least 6 characters');
});

test('login: right and wrong', async () => {
  const person = await t.person('worker');
  const res = await login(person.email.toUpperCase());
  t.expect(res, 200, 'Login successful');
  t.recorded('login', res);

  // The cookie alone is enough.
  const cookie = res.headers.get('set-cookie').split(';')[0];
  t.expect(await t.call('GET', '/api/auth/me', { headers: { cookie } }), 200);

  t.expect(await login(person.email, 'wrong-password'), 401, 'Invalid email or password');
  t.expect(await login(t.newEmail()), 401, 'Invalid email or password');
  t.expect(await login(person.email, ''), 400, 'Password is required');
  t.expect(await login('nonsense'), 400, 'Please enter a valid email');
});

test('a suspended person is refused at login and with an old login', async () => {
  const admin = await t.admin();
  const person = await t.person('worker');
  t.expect(
    await t.call('PATCH', `/api/admin/users/${person.id}/status`, { as: admin, body: { isActive: false } }),
    200
  );
  t.expect(await login(person.email), 401, 'Account has been deactivated. Contact admin.');
  t.expect(await t.call('GET', '/api/auth/me', { as: person }), 401, 'Account deactivated. Please contact admin.');
});

test('google: new person, same person again, and an existing email', async () => {
  const post = (body) => t.call('POST', '/api/auth/google', { body });
  const email = t.newEmail('google');
  const who = { sub: `g-${t.tag}-1`, name: 'Google Person', email, picture: 'https://example.com/p.jpg' };

  const first = await post({ credential: google(who) });
  t.expect(first, 200, 'Google login successful');
  t.recorded('google new person', first);

  const again = await post({ code: google(who) });
  t.expect(again, 200);
  assert.equal(again.body.data._id, first.body.data._id);
  t.expect(await login(email, 'anything-at-all'), 401, 'Invalid email or password');

  const person = await t.person('hirer');
  const linked = await post({ credential: google({ ...who, sub: `g-${t.tag}-2`, email: person.email.toUpperCase() }) });
  t.expect(linked, 200);
  assert.equal(linked.body.data._id, person.id);
  assert.equal(linked.body.data.profilePhoto, who.picture);
  // The Google ID now finds the account, even when the Google email changes.
  const moved = await post({ credential: google({ ...who, sub: `g-${t.tag}-2`, email: t.newEmail() }) });
  assert.equal(moved.body.data._id, person.id);
  t.expect(await login(person.email), 200);
});

test('google: refusals', async () => {
  const post = (body) => t.call('POST', '/api/auth/google', { body });
  t.expect(await post({}), 400, 'Provide Google credential (ID token) or authorization code');
  t.expect(await post({ credential: 'bad' }), 401, 'Invalid Google token');
  t.expect(await post({ code: 'bad' }), 401, 'Invalid Google authorization code');
  t.expect(await post({ credential: google({ sub: 'x' }) }), 400, 'Invalid Google payload');
  t.expect(await post({ email: t.newEmail(), googleId: 'x' }), 400, 'Google authorization code is required');
});

test('me and logout', async () => {
  const person = await t.person('hirer');
  const me = await t.call('GET', '/api/auth/me', { as: person });
  t.expect(me, 200);
  t.recorded('me', me);
  t.expect(await t.call('GET', '/api/auth/me', { token: 'nonsense' }), 401, 'Invalid token');

  const out = await t.call('POST', '/api/auth/logout');
  t.expect(out, 200);
  t.recorded('logout', out);
  assert.match(out.headers.get('set-cookie'), /^kaamsetu_token=;/);
});

test('profile: own details change, email and role do not', async () => {
  const person = await t.person('worker');
  const res = await t.call('PUT', '/api/auth/profile', {
    as: person,
    body: {
      name: ' New Name ',
      phone: '9123456780',
      location: { city: 'Mumbai', area: 'Andheri', lat: 19.1, lng: 72.8 },
      profilePhoto: 'https://example.com/me.jpg',
      email: 'someone-else@example.com',
      role: 'admin',
      activeMode: 'hirer'
    }
  });
  t.expect(res, 200, 'Profile updated successfully');
  t.recorded('profile', res);
  assert.equal(res.body.data.email, person.email);
  assert.equal(res.body.data.role, 'user');
  assert.equal(res.body.data.activeMode, 'worker');

  // What is not sent stays. An empty phone removes the number.
  const second = await t.call('PUT', '/api/auth/profile', { as: person, body: { phone: '' } });
  t.recorded('profile without phone', second);
  t.recorded('profile read again', await t.call('GET', '/api/auth/me', { as: person }));
});

test('mode', async () => {
  const person = await t.person();
  const before = await t.call('GET', '/api/auth/me', { as: person });
  assert.equal(before.body.data.activeMode, null);
  const change = (mode) => t.call('PATCH', '/api/auth/mode', { as: person, body: { mode } });
  t.expect(await change('boss'), 400, 'Invalid mode. Must be "worker" or "hirer"');
  const res = await change('hirer');
  t.expect(res, 200);
  t.recorded('mode', res);
});

test('change password', async () => {
  const person = await t.person('worker');
  const change = (body) => t.call('PUT', '/api/auth/change-password', { as: person, body });
  t.expect(await change({ newPassword: 'New-pass-2026' }), 400, 'Current password and new password are required');
  t.expect(await change({ currentPassword: t.PASSWORD, newPassword: '123' }), 400, 'New password must be at least 6 characters');
  t.expect(await change({ currentPassword: 'wrong', newPassword: 'New-pass-2026' }), 401, 'Current password is incorrect');
  t.expect(await change({ currentPassword: t.PASSWORD, newPassword: 'New-pass-2026' }), 200, 'Password changed successfully');
  t.expect(await login(person.email), 401);
  t.expect(await login(person.email, 'New-pass-2026'), 200);
});

test('forgotten password', async () => {
  const forgot = (body) => t.call('POST', '/api/auth/forgot-password', { body });
  const reset = (token, password = 'Reset-pass-2026') =>
    t.call('POST', '/api/auth/reset-password', { body: { token, password } });
  const same = 'If that email is registered, a password reset link has been sent.';
  const bad = 'This reset link is invalid or has expired. Please request a new one.';

  t.expect(await forgot({}), 400, 'Email is required');
  t.expect(await forgot({ email: t.newEmail() }), 200, same);
  assert.equal(t.sentCount('mail'), 0);

  const person = await t.person('worker');
  t.expect(await forgot({ email: person.email.toUpperCase() }), 200, same);
  const mail = await t.sent('mail', (m) => m.to === person.email);
  assert.equal(mail.subject, 'Make a new KaamSetu password');
  const token = tokenIn(mail);

  t.expect(await reset(''), 400, 'Token and new password are required');
  t.expect(await reset(token, '123'), 400, 'Password must be at least 6 characters');
  t.expect(await reset('wrong'), 400, bad);
  t.expect(await reset(token), 200, 'Password reset successful. You can now log in with your new password.');
  t.expect(await reset(token), 400, bad);
  t.expect(await login(person.email), 401);
  t.expect(await login(person.email, 'Reset-pass-2026'), 200);

  const late = await t.person('worker');
  await forgot({ email: late.email });
  const lateToken = tokenIn(await t.sent('mail', (m) => m.to === late.email));
  await t.expireLinks(late.email);
  t.expect(await reset(lateToken), 400, bad);
});
