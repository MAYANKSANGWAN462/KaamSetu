/** What a hirer says about a worker. The average is kept on the worker's profile. */
const { db } = require('../db');
const { rename, joined, part } = require('../db/rows');
const { isId } = require('../utils/ids');
const { toUser } = require('./User');

const ALL = ['id', 'reviewer_id', 'reviewee_id', 'job_id', 'rating', 'comment', 'created_at', 'updated_at'];

const NAMES = {
  id: '_id',
  reviewer_id: 'reviewerId',
  reviewee_id: 'revieweeId',
  job_id: 'jobId',
  rating: 'rating',
  comment: 'comment',
  created_at: 'createdAt',
  updated_at: 'updatedAt'
};

/** Table row to API answer. Joined reviewer and job take the place of their IDs. */
function toReview(row) {
  if (!row) return null;
  const review = rename(row, NAMES);
  const [reviewer, job] = [part(row, 'reviewer'), part(row, 'job')];
  if (reviewer) review.reviewerId = toUser(reviewer);
  if (job) review.jobId = { _id: job.id, title: job.title };
  return review;
}

async function createReview({ jobId, reviewerId, revieweeId, rating, comment }, tx) {
  const [row] = await tx('reviews')
    .insert({ job_id: jobId, reviewer_id: reviewerId, reviewee_id: revieweeId, rating, comment })
    .returning(ALL);
  return toReview(row);
}

const findReviewById = async (id) => (isId(id) ? toReview(await db('reviews').where({ id }).first(ALL)) : null);

const hasReviewed = async (jobId, reviewerId, workerId) =>
  Boolean(await db('reviews').where({ job_id: jobId, reviewer_id: reviewerId, reviewee_id: workerId }).first('id'));

const jobHasReview = async (jobId, tx) => Boolean(await tx('reviews').where({ job_id: jobId }).first('id'));

/** Null when the review was deleted meanwhile. */
async function updateReview(id, { rating, comment }, tx) {
  const row = {};
  if (rating !== undefined) row.rating = rating;
  if (comment !== undefined) row.comment = comment;
  if (!Object.keys(row).length) return toReview(await tx('reviews').where({ id }).first(ALL));
  const [saved] = await tx('reviews').where({ id }).update(row).returning(ALL);
  return toReview(saved);
}

const deleteReview = (id, tx) => tx('reviews').where({ id }).delete();

/** Newest first, with the reviewer, and with the job's title when `withJob` is set. */
async function listReviewsOf(workerId, { limit, offset = 0, withJob = false }) {
  const query = db('reviews')
    .join('users as reviewer', 'reviewer.id', 'reviews.reviewer_id')
    .where('reviews.reviewee_id', workerId)
    .select(...ALL.map((c) => `reviews.${c}`), ...joined('reviewer', ['id', 'name', 'profile_photo']))
    .orderBy([{ column: 'reviews.created_at', order: 'desc' }, { column: 'reviews.id', order: 'desc' }])
    .limit(limit)
    .offset(offset);
  if (withJob) query.leftJoin('jobs as job', 'job.id', 'reviews.job_id').select(...joined('job', ['id', 'title']));
  return (await query).map(toReview);
}

/** How often each number of stars was given: [{ rating, count }], fewest stars first. */
const countStars = (workerId) =>
  db('reviews').where({ reviewee_id: workerId }).select('rating').count('* as count').groupBy('rating').orderBy('rating');

module.exports = {
  createReview,
  findReviewById,
  hasReviewed,
  jobHasReview,
  updateReview,
  deleteReview,
  listReviewsOf,
  countStars
};
