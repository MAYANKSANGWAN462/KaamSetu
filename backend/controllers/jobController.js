const { db } = require('../db');
const Job = require('../models/Job');
const { countOfJob, countAccepted, deleteOfJob, listOfWorkerWithWholeJobs } = require('../models/Application');
const { jobHasPayment } = require('../models/Payment');
const { jobHasReview } = require('../models/Review');
const { isValidCategory, CATEGORY_SLUGS } = require('../constants/categories');
const { hasInteraction } = require('../utils/interaction');
const { toPublicUser } = require('../utils/sanitizeUser');
const { readPlace, readPosition, readCity } = require('../utils/place');
const { readPage, totalPages } = require('../utils/paging');
const { Refusal, sendError } = require('../utils/answers');
const { sendLive } = require('../utils/live');

const toNum = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

function parseWage(body) {
  const w = body.wage || {};
  const amount = toNum(w.amount ?? body.wageAmount ?? body.budget, 0);
  const unit = ['hourly', 'daily', 'job'].includes(w.unit) ? w.unit : 'daily';
  return { amount: Math.max(0, amount), unit };
}

const readWorkersRequired = (value) => Math.max(1, Math.ceil(toNum(value, 1)));

const readDuration = (value) => String(value || '').trim().slice(0, 100);

const readSkills = (value) =>
  Array.isArray(value) ? value.map((s) => String(s).trim()).filter(Boolean).slice(0, 30) : [];

/** A date, null for "no date", or undefined when it cannot be read. */
function readStartDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

const isOwnerOrAdmin = (job, user) => job.hirerId === user._id || user.role === 'admin';

/* ─── POST /api/jobs ──────────────────────────────────────── */

const createJob = async (req, res) => {
  try {
    const { title, description, category } = req.body;

    if (!title || !description || !category) {
      return res.status(400).json({
        success: false,
        message: 'title, description, and category are required'
      });
    }

    if (!isValidCategory(category)) {
      return res.status(400).json({
        success: false,
        message: `Invalid category. Valid values: ${CATEGORY_SLUGS.join(', ')}`
      });
    }

    const location = readPlace(req.body.location);
    if (!location.address && location.lat === null) {
      return res.status(400).json({
        success: false,
        message: 'location must include address or lat/lng coordinates'
      });
    }

    const job = await Job.createJob(req.user._id, {
      title: String(title).trim(),
      description: String(description).trim(),
      category: String(category).trim(),
      wage: parseWage(req.body),
      workersRequired: readWorkersRequired(req.body.workersRequired),
      duration: readDuration(req.body.duration),
      requiredSkills: readSkills(req.body.requiredSkills),
      location,
      startDate: readStartDate(req.body.startDate)
    });

    return res.status(201).json({
      success: true,
      message: 'Job posted successfully',
      data: job
    });
  } catch (error) {
    return sendError(res, 'createJob', error);
  }
};

/* ─── GET /api/jobs ───────────────────────────────────────── */

const getJobs = async (req, res) => {
  try {
    const { q, category, status, sort, city, lat, lng, latitude, longitude, radiusKm, minWage, maxWage } = req.query;

    if (category && category !== 'all' && !isValidCategory(category)) {
      return res.status(400).json({
        success: false,
        message: `Invalid category. Valid values: ${CATEGORY_SLUGS.join(', ')}`
      });
    }

    const here = readPosition(lat ?? latitude, lng ?? longitude);
    const paging = readPage(req.query, { limit: 10, max: 50 });
    const { jobs, total } = await Job.searchJobs(
      {
        text: String(q || '').trim(),
        category: category && category !== 'all' ? category : undefined,
        // Default to open jobs only unless explicitly requested
        status: status && status !== 'all' ? String(status) : 'open',
        city: readCity(city),
        // Role rule: never surface the requester's own jobs in browse.
        notHirerId: req.user?._id,
        here: here.lat === null ? null : here,
        radiusKm: Math.min(200, Math.max(5, toNum(radiusKm ?? 50, 50))),
        minWage: minWage ? toNum(minWage, 0) : undefined,
        maxWage: maxWage ? toNum(maxWage, undefined) : undefined
      },
      sort,
      paging
    );

    return res.json({
      success: true,
      data: {
        jobs,
        pagination: { page: paging.page, limit: paging.limit, total, totalPages: totalPages(total, paging.limit) }
      }
    });
  } catch (error) {
    return sendError(res, 'getJobs', error);
  }
};

/* ─── GET /api/jobs/mine ──────────────────────────────────── */

const getMyJobs = async (req, res) => {
  try {
    return res.json({ success: true, data: await Job.listJobsOfHirer(req.user._id) });
  } catch (error) {
    return sendError(res, 'getMyJobs', error);
  }
};

/* ─── GET /api/jobs/applications/my ───────────────────────── */

const getMyApplicationsWithJobs = async (req, res) => {
  try {
    return res.json({ success: true, data: await listOfWorkerWithWholeJobs(req.user._id) });
  } catch (error) {
    return sendError(res, 'getMyApplicationsWithJobs', error);
  }
};

/* ─── GET /api/jobs/:id ───────────────────────────────────── */

const getJobById = async (req, res) => {
  try {
    const job = await Job.findJobWithHirer(req.params.id);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    // Only return application count publicly — not the full applicant list
    const applicationCount = await countOfJob(job._id);

    // Interaction-gate the hirer's contact info; flag ownership for the UI.
    const requester = req.user || null;
    const isOwn = requester?._id === job.hirerId._id;
    const includeContact =
      isOwn ||
      requester?.role === 'admin' ||
      (requester ? await hasInteraction(requester._id, job.hirerId._id) : false);

    return res.json({
      success: true,
      data: { ...job, hirerId: toPublicUser(job.hirerId, { includeContact }), applicationCount, isOwn }
    });
  } catch (error) {
    return sendError(res, 'getJobById', error);
  }
};

/* ─── PUT /api/jobs/:id ───────────────────────────────────── */

/** The fields a hirer may change, out of whatever was sent. */
function readChanges(body) {
  const changes = {};
  if (body.title !== undefined) changes.title = String(body.title).trim();
  if (body.description !== undefined) changes.description = String(body.description).trim();
  if (body.category !== undefined) changes.category = String(body.category).trim();
  if (body.workersRequired !== undefined) changes.workersRequired = readWorkersRequired(body.workersRequired);
  if (body.duration !== undefined) changes.duration = readDuration(body.duration);
  if (body.requiredSkills !== undefined) changes.requiredSkills = readSkills(body.requiredSkills);
  if (body.location !== undefined) changes.location = readPlace(body.location);
  if (body.wage !== undefined || body.wageAmount !== undefined || body.budget !== undefined) {
    changes.wage = parseWage(body);
  }
  if (body.startDate !== undefined) changes.startDate = readStartDate(body.startDate);
  return changes;
}

const updateJob = async (req, res) => {
  try {
    const job = await Job.findJobById(req.params.id);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    if (!isOwnerOrAdmin(job, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this job'
      });
    }

    if (req.body.category !== undefined && job.status === 'open' && !isValidCategory(req.body.category)) {
      return res.status(400).json({
        success: false,
        message: `Invalid category. Valid values: ${CATEGORY_SLUGS.join(', ')}`
      });
    }

    const updated = job.status === 'open' && (await Job.updateOpenJob(job._id, readChanges(req.body)));
    if (!updated) {
      return res.status(400).json({
        success: false,
        message: 'Only open jobs can be updated'
      });
    }

    return res.json({
      success: true,
      message: 'Job updated successfully',
      data: updated
    });
  } catch (error) {
    return sendError(res, 'updateJob', error);
  }
};

/* ─── DELETE /api/jobs/:id → permanent hard-delete ───────── */

/** A job that someone was paid for, or that has a review, stays. Says what the hirer can do instead. */
function refuseToDelete(job, what) {
  const canClose = ['open', 'filled', 'in_progress'].includes(job.status);
  throw new Refusal(
    400,
    canClose
      ? `This job has a ${what}, so it cannot be deleted. You can close it instead.`
      : `This job has a ${what}, so it cannot be deleted. It stays in your list as a record.`
  );
}

const deleteJob = async (req, res) => {
  try {
    const { job, waitingWorkers } = await db.transaction(async (tx) => {
      // Held until the end, so nobody applies or gets accepted while the job is going away.
      const found = await Job.lockJob(req.params.id, tx);
      if (!found) throw new Refusal(404, 'Job not found');
      if (!isOwnerOrAdmin(found, req.user)) throw new Refusal(403, 'Not authorized to delete this job');

      // Block deletion when a worker has already been committed (accepted application).
      // The hirer should use "Close Job" to cancel instead.
      if ((await countAccepted(found._id, tx)) > 0) {
        throw new Refusal(400, 'Cannot delete a job that has accepted workers. Close the job instead.');
      }
      if (await jobHasPayment(found._id, tx)) refuseToDelete(found, 'payment');
      if (await jobHasReview(found._id, tx)) refuseToDelete(found, 'review');

      const waiting = await deleteOfJob(found._id, tx);
      await Job.deleteJob(found._id, tx);
      return { job: found, waitingWorkers: waiting };
    });

    // Tell the workers who were still waiting for an answer.
    waitingWorkers.forEach((workerId) => {
      sendLive(workerId, 'jobCancelled', { jobId: job._id, title: job.title });
    });

    return res.json({
      success: true,
      message: 'Job deleted successfully'
    });
  } catch (error) {
    return sendError(res, 'deleteJob', error);
  }
};

/* ─── PATCH /api/jobs/:id/status ─────────────────────────── */

// Allowed transitions: from → [to...]
const ALLOWED_TRANSITIONS = {
  open:        ['in_progress', 'cancelled'], // in_progress: with fewer workers than asked for
  filled:      ['in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],  // cancelled: worker abandoned mid-job
  completed:   [],
  cancelled:   ['open'],
};

const updateJobStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['open', 'filled', 'in_progress', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Valid values: ${validStatuses.join(', ')}`
      });
    }
    const jobId = await db.transaction(async (tx) => {
      // Held until the end, so no worker is accepted or leaves while the status changes.
      const job = await Job.lockJob(req.params.id, tx);
      if (!job) throw new Refusal(404, 'Job not found');
      if (!isOwnerOrAdmin(job, req.user)) throw new Refusal(403, 'Not authorized');
      if (!ALLOWED_TRANSITIONS[job.status].includes(status)) {
        throw new Refusal(400, `Cannot move job from '${job.status}' to '${status}'`);
      }
      if (job.status === 'open' && status === 'in_progress' && !(await countAccepted(job._id, tx))) {
        throw new Refusal(400, 'Accept at least one worker before the work starts');
      }
      await Job.setJobStatus(job._id, status, tx);
      return job._id;
    });

    return res.json({ success: true, message: `Job marked as ${status}`, data: { _id: jobId, status } });
  } catch (error) {
    return sendError(res, 'updateJobStatus', error);
  }
};

module.exports = {
  createJob,
  getJobs,
  getMyJobs,
  getMyApplicationsWithJobs,
  getJobById,
  updateJob,
  deleteJob,
  updateJobStatus
};
