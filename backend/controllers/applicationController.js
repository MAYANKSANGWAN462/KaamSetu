const { db } = require('../db');
const Application = require('../models/Application');
const { findJobById, lockJob, setJobStatus } = require('../models/Job');
const { findUserById } = require('../models/User');
const { makeConversationId } = require('../utils/conversationId');
const { Refusal, sendError } = require('../utils/answers');
const { sendLive } = require('../utils/live');

/* ─── POST /api/applications ─────────────────────────────── */
// Worker applies to a job. A worker profile is optional.

const applyToJob = async (req, res) => {
  try {
    const { jobId } = req.body;
    if (!jobId) {
      return res.status(400).json({ success: false, message: 'jobId is required' });
    }

    const { job, application } = await db.transaction(async (tx) => {
      // Held until the end, so the job cannot be filled, closed or deleted in between.
      const found = await lockJob(jobId, tx, 'share');
      if (!found) throw new Refusal(404, 'Job not found');
      if (found.status !== 'open') throw new Refusal(400, 'This job is no longer accepting applications');
      if (found.hirerId === req.user._id) throw new Refusal(400, 'You cannot apply to your own job posting');

      // The table allows one application per job and worker. A second one ends in
      // "You have already applied for this job" (utils/dbErrors.js), also after a double tap.
      const created = await Application.createApplication(
        { jobId: found._id, workerId: req.user._id, hirerId: found.hirerId },
        tx
      );
      return { job: found, application: created };
    });

    sendLive(job.hirerId, 'newApplication', {
      jobId: job._id,
      jobTitle: job.title,
      workerId: req.user._id,
      workerName: req.user.name,
      applicationId: application._id,
      message: 'A worker has applied for your job'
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
      return res.status(400).json({ success: false, message: 'workerId is required' });
    }

    const worker = await findUserById(workerId);
    if (!worker) {
      return res.status(404).json({ success: false, message: 'Worker not found' });
    }
    if (worker._id === req.user._id) {
      return res.status(400).json({ success: false, message: 'You cannot contact yourself' });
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

    const application = await Application.createApplication({ workerId: worker._id, hirerId: req.user._id });

    sendLive(worker._id, 'hirerContact', {
      hirerId: req.user._id,
      applicationId: application._id,
      message: 'A hirer wants to connect with you'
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
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    if (job.hirerId !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view applicants for this job'
      });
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
      return res.status(400).json({
        success: false,
        message: 'Provide jobId or workerId as query parameter'
      });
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
      return res.status(400).json({
        success: false,
        message: 'Status must be "accepted", "rejected", or "abandoned"'
      });
    }

    const found = await Application.findApplicationById(req.params.id);
    if (!found) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    if (req.user.role !== 'admin' && found.hirerId !== req.user._id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this application'
      });
    }

    const { application, filledJob } = await db.transaction(async (tx) => {
      // The job is held while its workers are counted, so two taps cannot accept too many.
      const job = found.jobId ? await lockJob(found.jobId, tx) : null;
      const current = await Application.lockApplication(found._id, tx);
      if (!current) throw new Refusal(404, 'Application not found');

      // 'abandoned' is only valid for an already-accepted application (worker left mid-job)
      if (status === 'abandoned' && current.status !== 'accepted') {
        throw new Refusal(400, 'Can only mark accepted workers as abandoned');
      }
      if (status !== 'accepted' || !job) {
        return { application: await Application.setApplicationStatus(current._id, status, tx), filledJob: null };
      }

      if (current.status === 'withdrawn') throw new Refusal(400, 'This worker took the application back');
      if (['completed', 'cancelled'].includes(job.status)) {
        throw new Refusal(400, 'This job is over, so nobody can be accepted any more');
      }
      if ((await Application.countAccepted(job._id, tx)) >= job.workersRequired) {
        throw new Refusal(
          400,
          `This job only needs ${job.workersRequired} worker(s) and that quota is already filled`
        );
      }
      const accepted = await Application.setApplicationStatus(current._id, 'accepted', tx);
      // Work that started with fewer people goes on. Only an open job becomes "filled".
      if (job.status !== 'open' || (await Application.countAccepted(job._id, tx)) < job.workersRequired) {
        return { application: accepted, filledJob: null };
      }
      await setJobStatus(job._id, 'filled', tx);
      return { application: accepted, filledJob: { _id: job._id, status: 'filled' } };
    });

    sendLive(application.workerId, 'applicationStatusUpdate', {
      applicationId: application._id,
      status: application.status,
      jobId: application.jobId ?? undefined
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
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    if (found.workerId !== req.user._id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to withdraw this application'
      });
    }

    const { application, wasAccepted } = await db.transaction(async (tx) => {
      // Held, so the hirer cannot finish the job in between.
      const job = found.jobId ? await lockJob(found.jobId, tx, 'share') : null;
      const current = await Application.lockApplication(found._id, tx);
      if (!current) throw new Refusal(404, 'Application not found');
      if (!['pending', 'accepted'].includes(current.status)) {
        throw new Refusal(400, `Cannot withdraw an application with status '${current.status}'`);
      }
      // Leaving finished work would also take away the way to be paid for it.
      if (current.status === 'accepted' && job?.status === 'completed') {
        throw new Refusal(400, 'This work is finished, so you cannot leave it any more');
      }
      return {
        application: await Application.setApplicationStatus(current._id, 'withdrawn', tx),
        wasAccepted: current.status === 'accepted'
      };
    });

    sendLive(application.hirerId, 'applicationWithdrawn', {
      applicationId: application._id,
      workerId: application.workerId,
      jobId: application.jobId ?? undefined,
      wasAccepted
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
