/**
 * Both searches. Everything is placed around an empty spot in the ocean and marked with
 * the run's tag, so other rows in the database do not matter.
 */
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');
const { haversineDistance, smartScore, wageBoundsFromAmounts } = require('../utils/helpers');

const t = useServer('search');
const HERE = { lat: -45, lng: -130 };
// One degree of latitude is about 111.2 km.
const north = (km) => ({ lat: HERE.lat + km / 111.195, lng: HERE.lng });
const BAD_CATEGORY = 'Invalid category. Valid values: Construction, Agriculture, Household, Technical, Other';

async function search(path, query, as) {
  const res = await t.call('GET', `${path}?${new URLSearchParams(query)}`, { as });
  t.expect(res, 200);
  return res.body.data;
}

/** The distance and score of each row must be what utils/helpers.js says. */
function checkNumbers(rows, { perspective, wages, radius = 50, from = HERE, rating = () => 0 }) {
  const { min, max } = wageBoundsFromAmounts(wages);
  for (const row of rows) {
    const { lat, lng } = row.location;
    const km = from && lat !== undefined ? haversineDistance(from.lat, from.lng, lat, lng) : null;
    if (km === null) assert.equal(row.distanceKm, null);
    else assert.ok(Math.abs(row.distanceKm - km) < 0.01, `${row.distanceKm} km, expected ${km}`);
    const score = smartScore(
      { distanceKm: km, wageAmount: row.wage.amount, ratingAvg: rating(row), createdAt: row.createdAt },
      { perspective, wageMin: min, wageMax: max, maxDistanceKm: radius }
    );
    assert.ok(Math.abs(row.smartScore - score) < 0.001, `score ${row.smartScore}, expected ${score}`);
  }
}

/* ─── Jobs ─── */

let hirer;
let worker;
const WAGES = [500, 900, 700, 300, 700];

before(async () => {
  hirer = await t.person('hirer', { location: { city: 'Delhi', area: 'Rohini' } });
  worker = await t.person('worker');
  // Oldest first.
  await t.job(hirer, { title: `near ${t.tag}`, wage: { amount: 500 }, location: { address: 'near', ...HERE } });
  await t.job(hirer, { title: `middle ${t.tag}`, category: 'Plumber', wage: { amount: 900 }, location: { address: 'middle', ...north(30) } });
  await t.job(hirer, { title: `far ${t.tag}`, wage: { amount: 700 }, location: { address: 'far', ...north(150) } });
  await t.job(hirer, { title: 'nowhere', description: `100% good_job (now) ${t.tag}`, wage: { amount: 300 }, location: { address: 'nowhere' } });
  await t.job(hirer, { title: `close ${t.tag}`, category: 'Plumber', wage: { amount: 700 }, location: { address: 'close', ...north(4) } });
  const closed = await t.job(hirer, { title: `closed ${t.tag}`, wage: { amount: 5000 }, location: { address: 'closed', ...HERE } });
  await t.setJob(hirer, closed, 'cancelled');
  await makeWorkers();
});

const jobs = (query = {}, as) => search('/api/jobs', { q: t.tag, limit: 50, ...query }, as);
const places = (data) => data.jobs.map((j) => j.location.address);

test('jobs: newest first, only open ones, found by words', async () => {
  const data = await jobs();
  assert.deepEqual(places(data), ['close', 'nowhere', 'far', 'middle', 'near']);
  checkNumbers(data.jobs, { perspective: 'worker', wages: WAGES, from: null });
  t.recorded('jobs', { status: 200, body: data });

  assert.deepEqual(places(await jobs({ q: `MIDDLE ${t.tag.toUpperCase()}` })), ['middle']);
  assert.deepEqual(places(await jobs({ q: `100% good_job (now) ${t.tag}` })), ['nowhere']);
  assert.deepEqual(places(await jobs({ q: `.*${t.tag}` })), []);
  assert.deepEqual(places(await jobs({ q: `%${t.tag}` })), []);
  assert.deepEqual(places(await jobs({ q: `_${t.tag}` })), []);
});

test('jobs: category, status and pay', async () => {
  assert.deepEqual(places(await jobs({ category: 'Plumber' })), ['close', 'middle']);
  assert.deepEqual(places(await jobs({ category: 'all' })).length, 5);
  t.expect(await t.call('GET', '/api/jobs?category=Astronaut'), 400, BAD_CATEGORY);
  assert.deepEqual(places(await jobs({ status: 'cancelled' })), ['closed']);
  assert.deepEqual(places(await jobs({ status: 'all' })).length, 5, '"all" means open, as in version 1');
  assert.deepEqual(places(await jobs({ status: 'nonsense' })), []);
  assert.deepEqual(places(await jobs({ minWage: 700 })), ['close', 'far', 'middle']);
  assert.deepEqual(places(await jobs({ maxWage: 500 })), ['nowhere', 'near']);
  assert.deepEqual(places(await jobs({ minWage: 500, maxWage: 700 })), ['close', 'far', 'near']);
});

test('jobs: distance', async () => {
  // 50 km unless asked. A job without a position is never left out.
  const near = await jobs({ ...HERE, sort: 'distance' });
  assert.deepEqual(places(near), ['near', 'close', 'middle', 'nowhere']);
  checkNumbers(near.jobs, { perspective: 'worker', wages: WAGES });

  const wide = await jobs({ latitude: HERE.lat, longitude: HERE.lng, radiusKm: 500, sort: 'distance' });
  assert.deepEqual(places(wide), ['near', 'close', 'middle', 'far', 'nowhere']);
  checkNumbers(wide.jobs, { perspective: 'worker', wages: WAGES, radius: 200 });

  assert.deepEqual(places(await jobs({ ...HERE, radiusKm: 1, sort: 'distance' })), ['near', 'close', 'nowhere'], '5 km is the least');
  assert.deepEqual(places(await jobs({ sort: 'distance' })), ['close', 'nowhere', 'far', 'middle', 'near'], 'newest first without a position');
});

test('jobs: other orders and pages', async () => {
  assert.deepEqual(places(await jobs({ sort: 'wage' })), ['middle', 'close', 'far', 'near', 'nowhere']);
  assert.deepEqual(places(await jobs({ sort: 'rating' })), ['close', 'nowhere', 'far', 'middle', 'near']);
  assert.deepEqual(places(await jobs({ sort: 'nonsense' })), ['close', 'nowhere', 'far', 'middle', 'near']);

  const page = await jobs({ limit: 2, page: 2 });
  assert.deepEqual(places(page), ['far', 'middle']);
  assert.deepEqual(page.pagination, { page: 2, limit: 2, total: 5, totalPages: 3 });
  checkNumbers(page.jobs, { perspective: 'worker', wages: WAGES, from: null });
  const after = await jobs({ limit: 2, page: 9 });
  assert.deepEqual(after, { jobs: [], pagination: { page: 9, limit: 2, total: 5, totalPages: 3 } });
  assert.equal((await jobs({ limit: 500 })).pagination.limit, 50);
});

test('jobs: my own jobs are not in the list', async () => {
  assert.deepEqual(places(await jobs({}, hirer)), []);
  assert.equal(places(await jobs({}, worker)).length, 5);
});

/* ─── Workers ─── */

const RATES = { near: 500, middle: 900, far: 700, nowhere: 300, close: 700 };
const people = {};

async function makeWorkers() {
  const at = { near: HERE, middle: north(30), far: north(150), nowhere: {}, close: north(4) };
  for (const [name, amount] of Object.entries(RATES)) {
    const person = await t.person('worker', { location: { city: name, area: '' } });
    await t.profile(person, {
      category: name === 'middle' ? 'Plumber' : 'Mason',
      skills: ['bricks', `skill-${t.tag}`],
      wage: { amount, unit: 'daily' },
      location: { address: name, ...at[name] }
    });
    people[name] = person;
  }
  await t.call('PATCH', '/api/workers/availability', { as: people.far, body: { isAvailable: false } });
  for (const [name, rating] of [['far', 5], ['near', 3], ['close', 4]]) {
    await t.contact(hirer, people[name]);
    t.expect(await t.call('POST', '/api/reviews', { as: hirer, body: { workerId: people[name].id, rating } }), 201);
  }
}

const workers = (query = {}, as) => search('/api/workers', { skill: t.tag, limit: 50, ...query }, as);
const names = (data) => data.workers.map((w) => w.location.address);
const numbers = { perspective: 'hirer', wages: Object.values(RATES), rating: (w) => w.rating.avg };

// "far" is not free, so that person comes last in every order.
test('workers: free people first, then first registered first, found by skill', async () => {
  const data = await workers();
  assert.deepEqual(names(data), ['near', 'middle', 'nowhere', 'close', 'far']);
  checkNumbers(data.workers, { ...numbers, from: null });
  t.recorded('workers', { status: 200, body: data });
  assert.equal(names(await workers({ skill: `SKILL-${t.tag}` })).length, 5);
  assert.deepEqual(names(await workers({ skill: `.*${t.tag}` })), []);
  assert.deepEqual(names(await workers({ skill: `%${t.tag}` })), []);
});

test('workers: filters', async () => {
  assert.deepEqual(names(await workers({ category: 'Plumber' })), ['middle']);
  t.expect(await t.call('GET', '/api/workers?category=Astronaut'), 400, BAD_CATEGORY);
  assert.deepEqual(names(await workers({ isAvailable: 'false' })), ['far']);
  assert.equal(names(await workers({ isAvailable: 'true' })).length, 4);
  assert.deepEqual(names(await workers({ minRating: 4 })), ['close', 'far']);
  assert.equal(names(await workers({ minRating: 0 })).length, 5);
  assert.deepEqual(names(await workers({ minWage: 700 })), ['middle', 'close', 'far']);
  assert.deepEqual(names(await workers({ maxWage: 500 })), ['near', 'nowhere']);
});

test('workers: distance', async () => {
  const near = await workers({ ...HERE });
  assert.deepEqual(names(near), ['near', 'close', 'middle', 'nowhere']);
  checkNumbers(near.workers, numbers);
  const wide = await workers({ ...HERE, radiusKm: 200 });
  assert.deepEqual(names(wide), ['near', 'close', 'middle', 'nowhere', 'far']);
  checkNumbers(wide.workers, { ...numbers, radius: 200 });
});

test('workers: orders and pages', async () => {
  assert.deepEqual(names(await workers({ sort: 'wage' })), ['middle', 'close', 'near', 'nowhere', 'far']);
  assert.deepEqual(names(await workers({ sort: 'rating' })), ['close', 'near', 'middle', 'nowhere', 'far']);
  assert.deepEqual(names(await workers({ sort: 'recent' })), ['close', 'nowhere', 'middle', 'near', 'far']);

  // Any other word means the mixed score.
  const best = await workers({ ...HERE, radiusKm: 200, sort: 'best' });
  const scores = best.workers.filter((w) => w.isAvailable).map((w) => w.smartScore);
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
  assert.deepEqual(names(best), ['near', 'close', 'nowhere', 'middle', 'far']);
  checkNumbers(best.workers, { ...numbers, radius: 200 });

  const page = await workers({ limit: 2, page: 3 });
  assert.deepEqual(names(page), ['far']);
  assert.deepEqual(page.pagination, { page: 3, limit: 2, total: 5, totalPages: 3 });
});

test('workers: my own profile is not in the list', async () => {
  assert.deepEqual(names(await workers({}, people.near)), ['middle', 'nowhere', 'close', 'far']);
});
