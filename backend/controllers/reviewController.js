const { db } = require('../db');
const Review = require('../models/Review');
const { findJobById } = require('../models/Job');
const { findForJobAndWorker, findBetween } = require('../models/Application');
const { lockProfile, refreshRating } = require('../models/WorkerProfile');
const { isId } = require('../utils/ids');
const { readPage, totalPages } = require('../utils/paging');
const { Refusal, sendError } = require('../utils/answers');

/** 1 to 5 stars, or null when it is something else. */
function readRating(value) {
  const rating = Number(value);
  return Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null;
}

const readComment = (value) => String(value).trim().slice(0, 2000);

/** Saves a change to a worker's reviews and the new average together. */
const withRating = (workerId, change) =>
  db.transaction(async (tx) => {
    await lockProfile(workerId, tx);
    const result = await change(tx);
    await refreshRating(workerId, tx);
    return result;
  });

/* ─── POST /api/reviews ───────────────────────────────────── */

const createReview = async (req, res) => {
  try {
    const { workerId, jobId, rating, comment } = req.body;

    if (!workerId || rating == null) {
      return res.status(400).json({
        success: false,
        message: 'workerId and rating are required'
      });
    }

    const stars = readRating(rating);
    if (!stars) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be an integer between 1 and 5'
      });
    }

    // If jobId provided, validate job ownership and completion
    if (jobId) {
      const job = await findJobById(jobId);
      if (!job) {
        return res.status(404).json({ success: false, message: 'Job not found' });
      }
      if (job.hirerId !== req.user._id) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to review this job'
        });
      }
      if (!['filled', 'in_progress', 'completed'].includes(job.status)) {
        return res.status(400).json({
          success: false,
          message: 'Reviews are only allowed after the job is filled'
        });
      }

      const application = await findForJobAndWorker(jobId, workerId);
      if (application?.status !== 'accepted') {
        return res.status(400).json({
          success: false,
          message: 'This worker was not accepted for the specified job'
        });
      }

      if (await Review.hasReviewed(jobId, req.user._id, workerId)) {
        return res.status(409).json({
          success: false,
          message: 'You have already rated this worker for this job'
        });
      }
    } else if (!(await findBetween(req.user._id, workerId))) {
      // Direct review without job — check interaction exists
      return res.status(403).json({
        success: false,
        message: 'You can only review workers you have interacted with'
      });
    }

    const review = await withRating(workerId, (tx) =>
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
      return res.status(400).json({ success: false, message: 'Invalid worker id' });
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
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    if (review.reviewerId !== req.user._id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this review'
      });
    }

    const changes = {};
    if (req.body.rating != null) {
      changes.rating = readRating(req.body.rating);
      if (!changes.rating) {
        return res.status(400).json({
          success: false,
          message: 'Rating must be an integer between 1 and 5'
        });
      }
    }
    if (req.body.comment !== undefined) changes.comment = readComment(req.body.comment);

    const updated = await withRating(review.revieweeId, async (tx) => {
      const saved = await Review.updateReview(review._id, changes, tx);
      if (!saved) throw new Refusal(404, 'Review not found');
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
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    if (review.reviewerId !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this review'
      });
    }

    await withRating(review.revieweeId, (tx) => Review.deleteReview(review._id, tx));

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
