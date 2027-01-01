/** /api/reviews: a review and the average it changes. */
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { useServer } = require('./helpers');

const t = useServer('reviews');
let hirer;
let admin;

before(async () => {
  hirer = await t.person('hirer', { name: 'Hirer' });
  admin = await t.admin();
});

const post = (body, as = hirer) => t.call('POST', '/api/reviews', { as, body });
const average = async (worker) => (await t.call('GET', `/api/workers/${worker.id}`)).body.data.rating;

async function newWorker() {
  const worker = await t.person('worker');
  await t.profile(worker);
  return worker;
}

test('review after a job', async () => {
  const worker = await newWorker();
  const { job } = await t.takenJob(hirer, worker);
  const res = await post({ workerId: worker.id, jobId: job._id, rating: 4, comment: '  Good work ' });
  t.expect(res, 201);
  t.recorded('job review', res);
  assert.deepEqual(await average(worker), { avg: 4, count: 1 });
  t.expect(await post({ workerId: worker.id, jobId: job._id, rating: 1 }), 409, 'You have already rated this worker for this job');

  t.expect(await post({ rating: 4 }), 400, 'workerId and rating are required');
  t.expect(await post({ workerId: worker.id }), 400, 'workerId and rating are required');
  for (const rating of [0, 6, 4.5, 'good']) {
    t.expect(await post({ workerId: worker.id, rating }), 400, 'Rating must be an integer between 1 and 5');
  }
  t.expect(await post({ workerId: worker.id, jobId: t.missingId(), rating: 4 }), 404, 'Job not found');
  t.expect(await post({ workerId: worker.id, jobId: job._id, rating: 4 }, await t.person('hirer')), 403, 'Not authorized to review this job');
  const open = await t.job(hirer);
  t.expect(await post({ workerId: worker.id, jobId: open._id, rating: 4 }), 400, 'Reviews are only allowed after the job is filled');
  const { job: filled } = await t.takenJob(hirer, worker);
  const stranger = await newWorker();
  t.expect(await post({ workerId: stranger.id, jobId: filled._id, rating: 4 }), 400, 'This worker was not accepted for the specified job');
});

test('review without a job, and the public list', async () => {
  const worker = await newWorker();
  t.expect(await post({ workerId: worker.id, rating: 5 }), 403, 'You can only review workers you have interacted with');
  await t.contact(hirer, worker);
  const direct = await post({ workerId: worker.id, rating: 5 });
  t.expect(direct, 201);
  t.recorded('direct review', direct);
  t.expect(await post({ workerId: worker.id, rating: 4 }), 201);
  const { job } = await t.takenJob(hirer, worker);
  t.expect(await post({ workerId: worker.id, jobId: job._id, rating: 5, comment: 'Again' }), 201);
  assert.deepEqual(await average(worker), { avg: 4.7, count: 3 });

  const list = (query = '') => t.call('GET', `/api/reviews/worker/${worker.id}${query}`);
  const all = await list();
  t.expect(all, 200);
  assert.deepEqual(all.body.data.reviews.map((r) => r.rating), [5, 4, 5]);
  assert.equal(all.body.data.averageRating, 4.7);
  t.recorded('public list', all);
  const page = (await list('?page=2&limit=2')).body.data;
  assert.equal(page.reviews.length, 1);
  assert.deepEqual([page.page, page.totalPages, page.total], [2, 2, 3]);
  t.recorded('nobody reviewed yet', await t.call('GET', `/api/reviews/worker/${t.missingId()}`));
  t.expect(await t.call('GET', '/api/reviews/worker/nonsense'), 400, 'Invalid worker id');
});

test('change and delete a review', async () => {
  const worker = await newWorker();
  await t.contact(hirer, worker);
  const review = (await post({ workerId: worker.id, rating: 2, comment: 'Late' })).body.data;
  const other = (await post({ workerId: worker.id, rating: 5 })).body.data;
  assert.deepEqual(await average(worker), { avg: 3.5, count: 2 });

  const change = (id, body, as = hirer) => t.call('PUT', `/api/reviews/${id}`, { as, body });
  const res = await change(review._id, { rating: 4 });
  t.expect(res, 200);
  t.recorded('changed', res);
  assert.deepEqual(await average(worker), { avg: 4.5, count: 2 });
  assert.equal((await change(review._id, { comment: ' Fine ' })).body.data.comment, 'Fine');
  t.expect(await change(review._id, { rating: 9 }), 400, 'Rating must be an integer between 1 and 5');
  t.expect(await change(review._id, { rating: 5 }, worker), 403, 'Not authorized to update this review');
  t.expect(await change(t.missingId(), { rating: 5 }), 404, 'Review not found');

  const remove = (id, as = hirer) => t.call('DELETE', `/api/reviews/${id}`, { as });
  t.expect(await remove(review._id, worker), 403, 'Not authorized to delete this review');
  const gone = await remove(review._id);
  t.expect(gone, 200, 'Review deleted successfully');
  t.recorded('deleted', gone);
  assert.deepEqual(await average(worker), { avg: 5, count: 1 });
  t.expect(await remove(review._id), 404, 'Review not found');
  t.expect(await remove(other._id, admin), 200);
  assert.deepEqual(await average(worker), { avg: 0, count: 0 });
});
