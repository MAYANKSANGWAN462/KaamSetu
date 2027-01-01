const Application = require('../models/Application');
const { findJobById, lockJob, setJobStatus } = require('../models/Job');
const { findUserById } = require('../models/User');
const { makeConversationId } = require('../utils/conversationId');
const { Refusal, refuse, sendError } = require('../utils/answers');
const { saveAndTell } = require('../utils/notify');
const { jobLink, tellApplicationStatus } = require('../utils/workNews');

/* ─── POST /api/applications ─────────────────────────────── */
// Worker applies to a job. A worker profile is optional.

const applyToJob = async (req, res) => {
  try {
    const { jobId } = req.body;
    if (!jobId) {
      return refuse(res, 400, 'JOB_ID_MISSING');
    }

    const application = await saveAndTell(async (tx, tell) => {
      // Held until the end, so the job cannot be filled, closed or deleted in between.
      const found = await lockJob(jobId, tx, 'share');
      if (!found) throw new Refusal(404, 'JOB_NOT_FOUND');
      if (found.status !== 'open') throw new Refusal(400, 'JOB_CLOSED_FOR_APPLYING');
      if (found.hirerId === req.user._id) throw new Refusal(400, 'OWN_JOB');

      // The table allows one application per job and worker. A second one ends in
      // "You have already applied for this job" (utils/dbErrors.js), also after a double tap.
      const created = await Application.createApplication(
        { jobId: found._id, workerId: req.user._id, hirerId: found.hirerId },
        tx
      );
      await tell.news([found.hirerId], {
        type: 'newApplication', actorId: req.user._id, values: { job: found.title }, link: jobLink(found._id)
      });
      tell.changed([found.hirerId, req.user._id], { kind: 'application.new', jobId: found._id, applicationId: created._id });
      return created;
    });

    return res.status(201).json({
      success: true,
      message: 'Application submitted successfully',
      data: application
    });
  } catch (error) {
    return sendError(res, 'applyToJob', error);
  }
};

/* ─── POST /api/applications/contact ─────────────────────── */
// Hirer contacts a worker directly (no job) — creates interaction

const contactWorker = async (req, res) => {
  try {
    const { workerId } = req.body;
    if (!workerId) {
      return refuse(res, 400, 'WORKER_ID_MISSING');
    }

    const worker = await findUserById(workerId);
    if (!worker) {
      return refuse(res, 404, 'WORKER_NOT_FOUND');
    }
    if (worker._id === req.user._id) {
      return refuse(res, 400, 'OWN_CONTACT');
    }

    const conversationId = makeConversationId(req.user._id, worker._id);

    const existing = await Application.findDirectContact(req.user._id, worker._id);
    if (existing) {
      return res.json({
        success: true,
        message: 'Interaction already exists',
        data: { application: existing, conversationId }
      });
    }

    const application = await saveAndTell(async (tx, tell) => {
      const created = await Application.createApplication({ workerId: worker._id, hirerId: req.user._id }, tx);
      await tell.news([worker._id], { type: 'hirerContact', actorId: req.user._id, link: `/messages/${conversationId}` });
      tell.changed([worker._id, req.user._id], { kind: 'contact.new', applicationId: created._id, conversationId });
      return created;
    });

    return res.status(201).json({
      success: true,
      message: 'Contact request sent',
      data: { application, conversationId }
    });
  } catch (error) {
    return sendError(res, 'contactWorker', error);
  }
};

/* ─── GET /api/applications/mine ─────────────────────────── */
// Worker sees their own applications

const getMyApplications = async (req, res) => {
  try {
    return res.json({ success: true, data: await Application.listOfWorker(req.user._id) });
  } catch (error) {
    return sendError(res, 'getMyApplications', error);
  }
};

/* ─── GET /api/applications/job/:jobId ───────────────────── */
// Hirer sees applicants for their job

const getJobApplicants = async (req, res) => {
  try {
    const job = await findJobById(req.params.jobId);
    if (!job) {
      return refuse(res, 404, 'JOB_NOT_FOUND');
    }

    if (job.hirerId !== req.user._id && req.user.role !== 'admin') {
      return refuse(res, 403, 'APPLICANTS_NOT_ALLOWED');
    }

    return res.json({ success: true, data: await Application.listOfJob(job._id) });
  } catch (error) {
    return sendError(res, 'getJobApplicants', error);
  }
};

/* ─── GET /api/applications/check ────────────────────────── */
// Check if interaction exists — used by frontend to show Message button

const checkInteraction = async (req, res) => {
  try {
    const { jobId, workerId } = req.query;

    if (!jobId && !workerId) {
      return refuse(res, 400, 'JOB_OR_WORKER_ID_MISSING');
    }

    // A worker asks "did I apply for this job", a hirer asks "do I know this worker".
    const interaction = jobId
      ? await Application.findForJobAndWorker(jobId, req.user._id)
      : await Application.findBetween(req.user._id, workerId);

    return res.json({
      success: true,
      data: {
        hasInteraction: Boolean(interaction),
        application: interaction,
        conversationId: interaction && makeConversationId(interaction.workerId, interaction.hirerId)
      }
    });
  } catch (error) {
    return sendError(res, 'checkInteraction', error);
  }
};

/* ─── PUT /api/applications/:id ──────────────────────────── */
// Hirer accepts, rejects, or marks a worker as abandoned.
// Admin can also update any application for dispute resolution.

const updateApplicationStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!['accepted', 'rejected', 'abandoned'].includes(status)) {
      return refuse(res, 400, 'APPLICATION_STATUS_NOT_VALID');
    }

    const found = await Application.findApplicationById(req.params.id);
    if (!found) {
      return refuse(res, 404, 'APPLICATION_NOT_FOUND');
    }

    if (req.user.role !== 'admin' && found.hirerId !== req.user._id) {
      return refuse(res, 403, 'APPLICATION_UPDATE_NOT_ALLOWED');
    }

    const { application, filledJob } = await saveAndTell(async (tx, tell) => {
      // The job is held while its workers are counted, so two taps cannot accept too many.
      const job = found.jobId ? await lockJob(found.jobId, tx) : null;
      const current = await Application.lockApplication(found._id, tx);
      if (!current) throw new Refusal(404, 'APPLICATION_NOT_FOUND');

      // 'abandoned' is only valid for an already-accepted application (worker left mid-job)
      if (status === 'abandoned' && current.status !== 'accepted') {
        throw new Refusal(400, 'ONLY_ACCEPTED_CAN_LEAVE');
      }
      if (status !== 'accepted' || !job) {
        const changed = await Application.setApplicationStatus(current._id, status, tx);
        await tellApplicationStatus(tx, tell, current, job, status);
        return { application: changed, filledJob: null };
      }

      if (current.status === 'withdrawn') throw new Refusal(400, 'WORKER_TOOK_IT_BACK');
      if (['completed', 'cancelled'].includes(job.status)) {
        throw new Refusal(400, 'JOB_IS_OVER');
      }
      if ((await Application.countAccepted(job._id, tx)) >= job.workersRequired) {
        throw new Refusal(400, 'JOB_IS_FULL', { values: { count: job.workersRequired } });
      }
      const accepted = await Application.setApplicationStatus(current._id, 'accepted', tx);
      await tellApplicationStatus(tx, tell, current, job, 'accepted');
      // Work that started with fewer people goes on. Only an open job becomes "filled".
      if (job.status !== 'open' || (await Application.countAccepted(job._id, tx)) < job.workersRequired) {
        return { application: accepted, filledJob: null };
      }
      await setJobStatus(job._id, 'filled', tx);
      return { application: accepted, filledJob: { _id: job._id, status: 'filled' } };
    });

    return res.json({
      success: true,
      message: `Application ${status}`,
      data: application,
      job: filledJob
    });
  } catch (error) {
    return sendError(res, 'updateApplicationStatus', error);
  }
};

/* ─── PATCH /api/applications/:id/withdraw ───────────────── */
// Worker withdraws a pending application or marks an accepted one as abandoned
// (they are leaving the job mid-way).

const withdrawApplication = async (req, res) => {
  try {
    const found = await Application.findApplicationById(req.params.id);
    if (!found) {
      return refuse(res, 404, 'APPLICATION_NOT_FOUND');
    }

    if (found.workerId !== req.user._id) {
      return refuse(res, 403, 'APPLICATION_WITHDRAW_NOT_ALLOWED');
    }

    const { application, wasAccepted } = await saveAndTell(async (tx, tell) => {
      // Held, so the hirer cannot finish the job in between.
      const job = found.jobId ? await lockJob(found.jobId, tx, 'share') : null;
      const current = await Application.lockApplication(found._id, tx);
      if (!current) throw new Refusal(404, 'APPLICATION_NOT_FOUND');
      if (!['pending', 'accepted'].includes(current.status)) {
        throw new Refusal(400, 'CANNOT_WITHDRAW', { values: { status: current.status } });
      }
      // Leaving finished work would also take away the way to be paid for it.
      if (current.status === 'accepted' && job?.status === 'completed') {
        throw new Refusal(400, 'WORK_IS_FINISHED');
      }
      const withdrawn = await Application.setApplicationStatus(current._id, 'withdrawn', tx);
      await tellApplicationStatus(tx, tell, current, job, 'withdrawn');
      return { application: withdrawn, wasAccepted: current.status === 'accepted' };
    });

    return res.json({
      success: true,
      message: wasAccepted
        ? 'You have been marked as withdrawn from this job. The hirer has been notified.'
        : 'Application withdrawn successfully.',
      data: application
    });
  } catch (error) {
    return sendError(res, 'withdrawApplication', error);
  }
};

module.exports = {
  applyToJob,
  contactWorker,
  getMyApplications,
  getJobApplicants,
  checkInteraction,
  updateApplicationStatus,
  withdrawApplication
};
