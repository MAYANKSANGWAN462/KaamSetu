/** The same sign-in with the rules of the live server: strong passwords and a checked email. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('auth-strict', { strict: true });

const register = (body) => t.call('POST', '/api/auth/register', { body });
const login = (email) => t.call('POST', '/api/auth/login', { body: { email, password: t.PASSWORD } });
const verify = (token) => t.call('GET', `/api/auth/verify-email${token ? `?token=${encodeURIComponent(token)}` : ''}`);
const tokenIn = (mail) => decodeURIComponent(mail.text.match(/token=([^\s]+)/)[1]);
const BAD_LINK = 'Invalid or expired verification link. Please register again.';

test('weak passwords are refused', async () => {
  const person = { name: 'Ramesh', email: t.newEmail() };
  t.expect(await register({ ...person, password: 'Ab1!' }), 400, 'Password must be at least 10 characters');
  t.expect(
    await register({ ...person, password: 'onlysmallletters' }),
    400,
    'Password must be at least 10 characters and include uppercase, lowercase, number, and special character'
  );
});

test('a new email account must be checked before login', async () => {
  const email = t.newEmail();
  const res = await register({ name: 'Ramesh', email, password: t.PASSWORD });
  t.expect(res, 201, 'Registration successful. Please verify your email before logging in.');
  t.recorded('register', res);
  assert.match(res.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=None/);

  t.expect(await login(email), 403, 'Please verify your email before logging in. Check your inbox.');

  const mail = await t.sent('mail', (m) => m.to === email);
  assert.equal(mail.subject, 'Is this your email? Tap the button');
  t.expect(await verify(), 400, 'Verification token is required');
  t.expect(await verify('wrong'), 400, BAD_LINK);
  t.expect(await verify(tokenIn(mail)), 200, 'Email verified successfully. You can now log in.');
  t.expect(await verify(tokenIn(mail)), 400, BAD_LINK);

  const signedIn = await login(email);
  t.expect(signedIn, 200);
  t.recorded('login', signedIn);
});

test('an old link no longer works', async () => {
  const email = t.newEmail();
  t.expect(await register({ name: 'Sunita', email, password: t.PASSWORD }), 201);
  const mail = await t.sent('mail', (m) => m.to === email);
  await t.expireLinks(email);
  t.expect(await verify(tokenIn(mail)), 400, BAD_LINK);
  t.expect(await login(email), 403);
});
