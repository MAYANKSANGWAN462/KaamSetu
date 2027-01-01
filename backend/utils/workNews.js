/** Who hears what when a job, or a request for it, changes. Used by the hirer, the worker and the admin. */
const { peopleOfJob } = require('../models/Application');

const jobLink = (jobId) => `/jobs/${jobId}`;

/** News about a job, only to workers whose request is in one of `to`. Everyone who asked gets the refresh. */
async function tellAboutJob(tx, tell, job, kind, { type, to = [], ...news } = {}) {
  const people = await peopleOfJob(job._id, tx);
  tell.changed([job.hirerId, ...people.map((p) => p.workerId)], { kind, jobId: job._id });
  const readers = people.filter((p) => to.includes(p.status)).map((p) => p.workerId);
  if (type) {
    await tell.news(readers, { type, actorId: job.hirerId, values: { job: job.title }, link: jobLink(job._id), ...news });
  }
}

const STEPS = {
  open: ['job.reopened', { type: 'jobOpenedAgain', to: ['pending', 'accepted'] }],
  filled: ['job.filled'],
  in_progress: ['job.started', { type: 'jobStarted', to: ['accepted'] }],
  completed: ['job.completed', { type: 'jobFinished', to: ['accepted'] }],
  cancelled: ['job.closed', { type: 'jobClosed', to: ['pending', 'accepted'] }]
};

/** `job` as it was before. Nothing is said when it already had this status. */
async function tellJobStatus(tx, tell, job, status) {
  if (job.status !== status) await tellAboutJob(tx, tell, job, ...STEPS[status]);
}

const ANSWERS = {
  pending: { kind: 'application.reset' },
  accepted: { kind: 'application.accepted', type: 'applicationAccepted' },
  rejected: { kind: 'application.rejected', type: 'applicationRejected' },
  abandoned: { kind: 'application.abandoned', type: 'markedAsLeft' }
};

/** `before` is the application as it was. `job` is null when the hirer contacted the worker directly. */
async function tellApplicationStatus(tx, tell, before, job, status) {
  if (before.status === status) return;
  const { _id, workerId, hirerId } = before;
  const wasAccepted = before.status === 'accepted';
  const { kind, type } =
    status === 'withdrawn'
      ? { kind: wasAccepted ? 'application.left' : 'application.withdrawn', type: wasAccepted ? 'workerLeft' : 'workerTookBack' }
      : ANSWERS[status];
  // When someone gets the work, it may be gone for the others.
  const others = job && status === 'accepted' ? (await peopleOfJob(job._id, tx)).map((p) => p.workerId) : [];
  tell.changed([hirerId, workerId, ...others], { kind, applicationId: _id, ...(job ? { jobId: job._id } : {}) });
  if (!type || !job) return;
  const [reader, actorId] = status === 'withdrawn' ? [hirerId, workerId] : [workerId, hirerId];
  await tell.news([reader], { type, actorId, values: { job: job.title }, link: jobLink(job._id) });
}

module.exports = { jobLink, tellAboutJob, tellJobStatus, tellApplicationStatus };
