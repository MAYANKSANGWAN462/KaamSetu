/** /api/workers: own profile, availability, pictures and the public page. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('workers');
const BAD_CATEGORY = 'Invalid category. Valid values: Construction, Agriculture, Household, Technical, Other';

test('profile: create, change and read', async () => {
  const worker = await t.person('worker', { location: { city: 'Delhi', area: 'Rohini', lat: 28.7, lng: 77.1 } });
  const save = (method, body) => t.call(method, '/api/workers/profile', { as: worker, body });

  t.expect(
    await t.call('GET', '/api/workers/profile/me', { as: worker }),
    404,
    'No worker profile found. Please set up your profile.'
  );
  t.expect(await save('POST', { category: 'Astronaut' }), 400, BAD_CATEGORY);
  t.expect(await save('POST', { bio: 'No category' }), 400, 'Category is required to create a worker profile');

  const made = await save('POST', {
    category: 'Construction',
    subCategory: 'Mason',
    skills: [' bricks ', '', 'plaster'],
    bio: ' Ten years of walls ',
    yearsOfExperience: 10,
    wage: { amount: 750.5, unit: 'daily' },
    availabilityDays: ['Monday', 'Someday', 'Friday'],
    availabilityNote: 'Mornings',
    location: { address: 'Rohini, Delhi', lat: 28.73, lng: 77.07 },
    isAvailable: false
  });
  t.expect(made, 201, 'Profile created successfully');
  t.recorded('created', made);

  // What is empty stays as it was, except pay, place, years and days.
  const changed = await save('PUT', { bio: 'New words', wage: { amount: 900, unit: 'hourly' }, yearsOfExperience: 99 });
  t.expect(changed, 200, 'Profile updated successfully');
  t.recorded('changed, place taken from the account', changed);
  t.recorded('changed with POST', await save('POST', { category: 'Plumber', dailyRate: '650', location: 'Agra' }));

  const mine = await t.call('GET', '/api/workers/profile/me', { as: worker });
  t.expect(mine, 200);
  t.recorded('own profile', mine);
});

test('profile: the smallest one gets the usual values', async () => {
  const worker = await t.person('worker');
  const made = await t.call('POST', '/api/workers/profile', { as: worker, body: { category: 'Cook' } });
  t.expect(made, 201);
  t.recorded('smallest profile', made);
});

test('availability', async () => {
  const worker = await t.person('worker');
  const set = (method, body) => t.call(method, '/api/workers/availability', { as: worker, body });
  t.expect(await set('PATCH', { isAvailable: 'yes' }), 400, 'isAvailable must be a boolean (true or false)');
  t.expect(await set('PATCH', { isAvailable: true }), 404, 'Worker profile not found. Create your profile first.');
  await t.profile(worker);
  t.recorded('not available', await set('PATCH', { isAvailable: false }));
  t.recorded('available', await set('PUT', { isAvailable: true }));
});

test('pictures of past work', async () => {
  const worker = await t.person('worker');
  const upload = (count, type = 'image/jpeg', name = 'wall.jpg') => {
    const form = new FormData();
    for (let i = 0; i < count; i += 1) form.append('images', new Blob(['picture'], { type }), name);
    return t.call('POST', '/api/workers/portfolio', { as: worker, form });
  };
  const remove = (body, query = '') => t.call('DELETE', `/api/workers/portfolio${query}`, { as: worker, body });

  t.expect(await upload(1), 404, 'Worker profile not found. Create your profile first.');
  t.expect(await remove({ url: 'x' }), 404, 'Worker profile not found');
  await t.profile(worker);
  t.expect(await upload(0), 400, 'No files uploaded');
  t.expect(await upload(1, 'text/plain', 'notes.txt'), 400, 'Only image files are allowed (jpeg, jpg, png, webp)');

  const two = await upload(2);
  t.expect(two, 200, '2 image(s) uploaded');
  assert.equal(two.body.data.portfolio.length, 2);
  // Five is the limit: only three of these five are kept.
  const more = await upload(5);
  t.expect(more, 200, '3 image(s) uploaded');
  assert.equal(more.body.data.portfolio.length, 5);
  t.recorded('uploaded', more);
  t.expect(await upload(1), 400, 'Portfolio limit reached. Maximum 5 images allowed. Delete some to add more.');

  t.expect(await remove({}), 400, 'Image URL is required in request body or query string');
  t.expect(await remove({ url: 'https://example.com/other.jpg' }), 404, 'Image URL not found in portfolio');
  const [first, second] = more.body.data.portfolio;
  const gone = await remove({ url: first });
  t.expect(gone, 200, 'Image removed from portfolio');
  t.recorded('picture removed', gone);
  assert.equal(await t.sent('pictureDeleted'), 'kaamsetu/portfolio/fake-1');
  const byQuery = await remove(undefined, `?url=${encodeURIComponent(second)}`);
  assert.equal(byQuery.body.data.portfolio.length, 3);
});

test('public page', async () => {
  const worker = await t.person('worker', { phone: '9000000011', location: { city: 'Delhi', area: 'Rohini', lat: 28.7, lng: 77.1 } });
  await t.profile(worker, { location: { address: 'Rohini', lat: 28.7, lng: 77.1 } });
  const hirer = await t.person('hirer');
  const look = (as) => t.call('GET', `/api/workers/${worker.id}`, { as });

  t.recorded('seen by nobody signed in', await look());
  assert.equal((await look(hirer)).body.data.userId.phone, undefined);
  t.recorded('seen by the worker', await look(worker));

  await t.contact(hirer, worker);
  for (const rating of [5, 4, 5]) {
    t.expect(await t.call('POST', '/api/reviews', { as: hirer, body: { workerId: worker.id, rating, comment: 'Good' } }), 201);
  }
  const known = await look(hirer);
  assert.equal(known.body.data.userId.phone, '9000000011');
  assert.deepEqual(known.body.data.ratingBreakdown, [{ _id: 4, count: 1 }, { _id: 5, count: 2 }]);
  assert.deepEqual(known.body.data.rating, { avg: 4.7, count: 3 });
  t.recorded('seen after contact, with reviews', known);

  t.expect(await t.call('GET', `/api/workers/${hirer.id}`), 404, 'Worker not found');
  t.expect(await t.call('GET', `/api/workers/${t.missingId()}`), 404, 'Worker not found');
});
