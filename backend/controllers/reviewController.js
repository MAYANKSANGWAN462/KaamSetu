const Review = require('../models/Review');
const { findJobById } = require('../models/Job');
const { findForJobAndWorker, findBetween } = require('../models/Application');
const { lockProfile, refreshRating } = require('../models/WorkerProfile');
const { isId } = require('../utils/ids');
const { readPage, totalPages } = require('../utils/paging');
const { Refusal, refuse, sendError } = require('../utils/answers');
const { saveAndTell } = require('../utils/notify');

/** 1 to 5 stars, or null when it is something else. */
function readRating(value) {
  const rating = Number(value);
  return Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null;
}

const readComment = (value) => String(value).trim().slice(0, 2000);

/** Saves a change to a worker's reviews and the new average together. */
const withRating = ({ workerId, reviewerId, jobId }, change) =>
  saveAndTell(async (tx, tell) => {
    await lockProfile(workerId, tx);
    const result = await change(tx);
    await refreshRating(workerId, tx);
    tell.changed([workerId, reviewerId], { kind: 'review.changed', personId: workerId, ...(jobId ? { jobId } : {}) });
    return result;
  });

const peopleOf = ({ revieweeId, reviewerId, jobId }) => ({ workerId: revieweeId, reviewerId, jobId });

/* ─── POST /api/reviews ───────────────────────────────────── */

const createReview = async (req, res) => {
  try {
    const { workerId, jobId, rating, comment } = req.body;

    if (!workerId || rating == null) {
      return refuse(res, 400, 'REVIEW_FIELDS_MISSING');
    }

    const stars = readRating(rating);
    if (!stars) {
      return refuse(res, 400, 'RATING_NOT_VALID');
    }

    // If jobId provided, validate job ownership and completion
    if (jobId) {
      const job = await findJobById(jobId);
      if (!job) {
        return refuse(res, 404, 'JOB_NOT_FOUND');
      }
      if (job.hirerId !== req.user._id) {
        return refuse(res, 403, 'REVIEW_CREATE_NOT_ALLOWED');
      }
      if (!['filled', 'in_progress', 'completed'].includes(job.status)) {
        return refuse(res, 400, 'RATE_LATER');
      }

      const application = await findForJobAndWorker(jobId, workerId);
      if (application?.status !== 'accepted') {
        return refuse(res, 400, 'RATE_NOT_ACCEPTED');
      }

      if (await Review.hasReviewed(jobId, req.user._id, workerId)) {
        return refuse(res, 409, 'ALREADY_RATED');
      }
    } else if (!(await findBetween(req.user._id, workerId))) {
      // Direct review without job — check interaction exists
      return refuse(res, 403, 'RATE_NOT_CONNECTED');
    }

    const review = await withRating({ workerId, reviewerId: req.user._id, jobId }, (tx) =>
      Review.createReview(
        {
          jobId: jobId || null,
          reviewerId: req.user._id,
          revieweeId: workerId,
          rating: stars,
          comment: comment ? readComment(comment) : ''
        },
        tx
      )
    );

    return res.status(201).json({ success: true, data: review });
  } catch (error) {
    return sendError(res, 'createReview', error);
  }
};

/* ─── GET /api/reviews/worker/:workerId ──────────────────── */

const getWorkerReviews = async (req, res) => {
  try {
    const { workerId } = req.params;
    if (!isId(workerId)) {
      return refuse(res, 400, 'WORKER_ID_NOT_VALID');
    }
    const paging = readPage(req.query, { limit: 10 });

    const [reviews, stars] = await Promise.all([
      Review.listReviewsOf(workerId, { ...paging, withJob: true }),
      Review.countStars(workerId)
    ]);
    const total = stars.reduce((sum, s) => sum + s.count, 0);
    const average = total ? stars.reduce((sum, s) => sum + s.rating * s.count, 0) / total : 0;

    return res.json({
      success: true,
      data: {
        reviews,
        averageRating: Math.round(average * 10) / 10,
        ratingBreakdown: stars,
        page: paging.page,
        totalPages: totalPages(total, paging.limit),
        total
      }
    });
  } catch (error) {
    return sendError(res, 'getWorkerReviews', error);
  }
};

/* ─── PUT /api/reviews/:id ───────────────────────────────── */

const updateReview = async (req, res) => {
  try {
    const review = await Review.findReviewById(req.params.id);
    if (!review) {
      return refuse(res, 404, 'REVIEW_NOT_FOUND');
    }
    if (review.reviewerId !== req.user._id) {
      return refuse(res, 403, 'REVIEW_UPDATE_NOT_ALLOWED');
    }

    const changes = {};
    if (req.body.rating != null) {
      changes.rating = readRating(req.body.rating);
      if (!changes.rating) {
        return refuse(res, 400, 'RATING_NOT_VALID');
      }
    }
    if (req.body.comment !== undefined) changes.comment = readComment(req.body.comment);

    const updated = await withRating(peopleOf(review), async (tx) => {
      const saved = await Review.updateReview(review._id, changes, tx);
      if (!saved) throw new Refusal(404, 'REVIEW_NOT_FOUND');
      return saved;
    });

    return res.json({ success: true, data: updated });
  } catch (error) {
    return sendError(res, 'updateReview', error);
  }
};

/* ─── DELETE /api/reviews/:id ────────────────────────────── */

const deleteReview = async (req, res) => {
  try {
    const review = await Review.findReviewById(req.params.id);
    if (!review) {
      return refuse(res, 404, 'REVIEW_NOT_FOUND');
    }
    if (review.reviewerId !== req.user._id && req.user.role !== 'admin') {
      return refuse(res, 403, 'REVIEW_DELETE_NOT_ALLOWED');
    }

    await withRating(peopleOf(review), (tx) => Review.deleteReview(review._id, tx));

    return res.json({ success: true, message: 'Review deleted successfully' });
  } catch (error) {
    return sendError(res, 'deleteReview', error);
  }
};

module.exports = {
  createReview,
  getWorkerReviews,
  updateReview,
  deleteReview
};
