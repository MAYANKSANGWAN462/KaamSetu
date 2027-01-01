/** The language of a person, the emails in it, and refusals a website can translate. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');
const { LANGUAGES } = require('../constants/languages');
const { ERRORS, errorMessage } = require('../constants/errors');

const t = useServer('language');

const choose = (as, language) => t.call('PATCH', '/api/auth/language', { as, body: { language } });
const me = async (as) => (await t.call('GET', '/api/auth/me', { as })).body.data;
const DEVANAGARI = /[\u0900-\u097F]/;

test('the language is empty until someone chooses one', async () => {
  const person = await t.person('worker');
  assert.equal((await me(person)).language, null);

  for (const language of LANGUAGES) {
    const body = t.expect(await choose(person, language), 200);
    assert.equal(body.data.language, language);
  }
  assert.equal((await me(person)).language, LANGUAGES.at(-1));
});

test('an unknown language is refused and changes nothing', async () => {
  const person = await t.person('worker', { language: 'hi' });
  for (const language of ['xx', 'HI', '', null, ['hi'], { hi: 1 }]) {
    const body = t.expect(await choose(person, language), 400);
    assert.equal(body.code, 'LANGUAGE_NOT_VALID');
  }
  t.expect(await t.call('PATCH', '/api/auth/language', { body: { language: 'hi' } }), 401);
  assert.equal((await me(person)).language, 'hi');
});

test('signing up keeps the language, and an unknown one does not stop anyone', async () => {
  assert.equal((await me(await t.person('hirer', { language: 'hi' }))).language, 'hi');
  assert.equal((await me(await t.person('hirer', { language: 'klingon' }))).language, null);
});

test('other people do not see it', async () => {
  const person = await t.person('hirer', { language: 'hi' });
  const other = await t.person('worker');
  const seen = (await t.call('GET', `/api/users/${person.id}`, { as: other })).body.data;
  assert.equal('language' in seen, false);
});

test('the password email is in the language of its reader', async () => {
  const mailTo = async (language) => {
    const person = await t.person('worker', language ? { language } : {});
    t.expect(await t.call('POST', '/api/auth/forgot-password', { body: { email: person.email } }), 200);
    return t.sent('mail', (m) => m.to === person.email);
  };
  const hindi = await mailTo('hi');
  assert.match(hindi.subject, DEVANAGARI);
  assert.match(hindi.text, /\/reset-password\?token=/);

  const english = await mailTo(undefined);
  assert.doesNotMatch(english.subject + english.text, DEVANAGARI);

  // A language without texts yet gets English, not an empty email.
  const waiting = await mailTo('ta');
  assert.equal(waiting.subject, english.subject);
});

test('a refusal carries its code and the values of its sentence', async () => {
  const hirer = await t.person('hirer');
  const job = await t.job(hirer, { workersRequired: 1 });
  const [first, second] = [await t.person('worker'), await t.person('worker')];
  const [one, two] = [await t.apply(first, job), await t.apply(second, job)];
  await t.answer(hirer, one, 'accepted');
  const full = await t.call('PUT', `/api/applications/${two._id}/status`, { as: hirer, body: { status: 'accepted' } });
  assert.equal(full.body.code, 'JOB_IS_FULL');
  assert.deepEqual(full.body.values, { count: 1 });
  assert.equal(full.body.message, errorMessage('JOB_IS_FULL', { count: 1 }));

  const short = await t.call('POST', '/api/auth/register', { body: { name: 'Ramesh', email: t.newEmail(), password: 'abc' } });
  assert.deepEqual([short.body.code, short.body.values], ['PASSWORD_TOO_SHORT', { min: 6 }]);

  const broken = await t.call('POST', '/api/auth/login', { headers: { 'Content-Type': 'application/json' }, form: '{"email":' });
  assert.deepEqual([broken.status, broken.body.code], [400, 'BAD_REQUEST']);
});

test('every code has an English sentence', () => {
  for (const [code, sentence] of Object.entries(ERRORS)) {
    assert.match(code, /^[A-Z]+(_[A-Z]+)*$/);
    assert.ok(sentence.trim());
  }
  assert.throws(() => errorMessage('NO_SUCH_CODE'), /Unknown error code/);
});

test('a city is found in either spelling', async () => {
  const hirer = await t.person('hirer');
  const place = t.tag;
  const english = await t.job(hirer, { location: { address: `Rohini, ${place}-Delhi` } });
  const hindi = await t.job(hirer, { location: { address: `रोहिणी, ${place}-दिल्ली` } });
  const worker = await t.person('worker');
  await t.profile(worker, { location: { address: `रोहिणी, ${place}-दिल्ली` } });

  const find = async (path, list, ...cities) => {
    const query = cities.map((c) => `city=${encodeURIComponent(`${place}-${c}`)}`).join('&');
    return (await t.call('GET', `${path}?${query}`)).body.data[list].map((x) => x._id).sort();
  };
  assert.deepEqual(await find('/api/jobs', 'jobs', 'Delhi'), [english._id]);
  assert.deepEqual(await find('/api/jobs', 'jobs', 'Delhi', 'दिल्ली'), [english._id, hindi._id].sort());
  assert.equal((await find('/api/workers', 'workers', 'Delhi')).length, 0);
  assert.equal((await find('/api/workers', 'workers', 'Delhi', 'दिल्ली')).length, 1);
});
