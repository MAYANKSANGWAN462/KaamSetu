/**
 * An application connects a worker and a hirer: the worker applied to a job, or the hirer
 * contacted the worker directly (then there is no job). Any application, whatever its status,
 * lets the two write to each other and see each other's contact details.
 */
const { db } = require('../db');
const { rename, joined, part } = require('../db/rows');
const { isId } = require('../utils/ids');
const { toUser } = require('./User');
const { toProfile } = require('./WorkerProfile');
const { ALL_JOB_COLUMNS, toJob } = require('./Job');

const ALL = ['id', 'job_id', 'worker_id', 'hirer_id', 'status', 'created_at', 'updated_at'];

const NAMES = {
  id: '_id',
  job_id: 'jobId',
  worker_id: 'workerId',
  hirer_id: 'hirerId',
  status: 'status',
  created_at: 'createdAt',
  updated_at: 'updatedAt'
};

/** Table row to API answer. Joined job, worker and hirer take the place of their IDs. */
function toApplication(row) {
  if (!row) return null;
  const application = rename(row, NAMES);
  const [job, worker, hirer] = [part(row, 'job'), part(row, 'worker'), part(row, 'hirer')];
  if (job) application.jobId = toJob(job);
  if (worker) application.workerId = toUser(worker);
  if (hirer) application.hirerId = toUser(hirer);
  return application;
}

const applications = (conn = db) => conn('applications');
const own = ALL.map((c) => `applications.${c}`);
const newestFirst = [{ column: 'applications.created_at', order: 'desc' }, { column: 'applications.id', order: 'desc' }];

async function createApplication({ jobId = null, workerId, hirerId }, conn) {
  const [row] = await applications(conn)
    .insert({ job_id: jobId, worker_id: workerId, hirer_id: hirerId })
    .returning(ALL);
  return toApplication(row);
}

const findApplicationById = async (id) => (isId(id) ? toApplication(await applications().where({ id }).first(ALL)) : null);

/** Reads an application and holds it until the transaction ends. Lock its job first. */
const lockApplication = async (id, tx) => toApplication(await applications(tx).where({ id }).forUpdate().first(ALL));

const findForJobAndWorker = async (jobId, workerId) =>
  isId(jobId) && isId(workerId)
    ? toApplication(await applications().where({ job_id: jobId, worker_id: workerId }).first(ALL))
    : null;

/** The hirer's direct contact with this worker, without a job. */
const findDirectContact = async (hirerId, workerId) =>
  toApplication(
    await applications().where({ hirer_id: hirerId, worker_id: workerId }).whereNull('job_id').orderBy('created_at').first(ALL)
  );

/** The first application between this hirer and this worker, with or without a job. */
const findBetween = async (hirerId, workerId) =>
  isId(workerId)
    ? toApplication(await applications().where({ hirer_id: hirerId, worker_id: workerId }).orderBy(['created_at', 'id']).first(ALL))
    : null;

/** True when the two people are connected, whoever of them is the worker. */
async function areConnected(personA, personB) {
  if (!isId(personA) || !isId(personB)) return false;
  const row = await applications()
    .where({ worker_id: personA, hirer_id: personB })
    .orWhere({ worker_id: personB, hirer_id: personA })
    .first('id');
  return Boolean(row);
}

/** Everyone who asked for a job, and how it went: [{ workerId, status }]. */
const peopleOfJob = async (jobId, tx) =>
  (await applications(tx).where({ job_id: jobId }).select('worker_id', 'status')).map((row) => ({
    workerId: row.worker_id,
    status: row.status
  }));

/** Everyone this person has an application with, as the worker or as the hirer. */
async function connectedPeople(userId) {
  const { rows } = await db.raw(
    `SELECT hirer_id AS id FROM applications WHERE worker_id = :userId
     UNION
     SELECT worker_id FROM applications WHERE hirer_id = :userId`,
    { userId }
  );
  return rows.map((row) => row.id);
}

async function listOfWorker(workerId) {
  const rows = await applications()
    .leftJoin('jobs as job', 'job.id', 'applications.job_id')
    .join('users as hirer', 'hirer.id', 'applications.hirer_id')
    .where('applications.worker_id', workerId)
    .select(
      ...own,
      ...joined('job', [
        'id', 'title', 'description', 'category', 'wage_paise', 'wage_unit', 'lat', 'lng', 'address', 'status', 'hirer_id',
        'start_date', 'duration'
      ]),
      ...joined('hirer', ['id', 'name', 'profile_photo'])
    )
    .orderBy(newestFirst);
  return rows.map(toApplication);
}

async function listOfWorkerWithWholeJobs(workerId) {
  const rows = await applications()
    .leftJoin('jobs as job', 'job.id', 'applications.job_id')
    .where('applications.worker_id', workerId)
    .select(...own, ...joined('job', ALL_JOB_COLUMNS))
    .orderBy(newestFirst);
  return rows.map(toApplication);
}

/** Everyone who applied for a job, with a short form of their worker profile and whether the hirer rated them. */
async function listOfJob(jobId) {
  const rows = await applications()
    .join('users as worker', 'worker.id', 'applications.worker_id')
    .leftJoin('worker_profiles as profile', 'profile.user_id', 'applications.worker_id')
    .where('applications.job_id', jobId)
    .select(
      ...own,
      ...joined('worker', ['id', 'name', 'email', 'phone', 'profile_photo']),
      ...joined('profile', ['id', 'category', 'skills', 'wage_paise', 'wage_unit', 'rating_avg', 'rating_count', 'is_available']),
      db.raw(`EXISTS (
        SELECT 1 FROM reviews
        WHERE reviews.job_id = applications.job_id
          AND reviews.reviewer_id = applications.hirer_id
          AND reviews.reviewee_id = applications.worker_id
      ) AS is_rated`)
    )
    .orderBy(newestFirst);
  return rows.map((row) => ({
    ...toApplication(row),
    workerProfile: toProfile(part(row, 'profile')),
    isRated: row.is_rated
  }));
}

const countOfJob = async (jobId) => (await applications().where({ job_id: jobId }).count())[0].count;

const countAccepted = async (jobId, tx) =>
  (await applications(tx).where({ job_id: jobId, status: 'accepted' }).count())[0].count;

async function setApplicationStatus(id, status, conn) {
  if (!isId(id)) return null;
  const [row] = await applications(conn).where({ id }).update({ status }).returning(ALL);
  return toApplication(row);
}

/** Removes all applications of a job. */
const deleteOfJob = (jobId, tx) => applications(tx).where({ job_id: jobId }).delete();

async function listApplications({ status, jobId }, { limit, offset }) {
  if (jobId && !isId(jobId)) return { applications: [], total: 0 };
  const narrow = (q) => {
    if (status) q.where('applications.status', status);
    if (jobId) q.where('applications.job_id', jobId);
    return q;
  };
  const [rows, [{ count }]] = await Promise.all([
    narrow(applications())
      .join('users as worker', 'worker.id', 'applications.worker_id')
      .join('users as hirer', 'hirer.id', 'applications.hirer_id')
      .leftJoin('jobs as job', 'job.id', 'applications.job_id')
      .select(
        ...own,
        ...joined('worker', ['id', 'name', 'email']),
        ...joined('hirer', ['id', 'name', 'email']),
        ...joined('job', ['id', 'title', 'status'])
      )
      .orderBy(newestFirst)
      .limit(limit)
      .offset(offset),
    narrow(applications()).count()
  ]);
  return { applications: rows.map(toApplication), total: count };
}

module.exports = {
  createApplication,
  findApplicationById,
  lockApplication,
  findForJobAndWorker,
  findDirectContact,
  findBetween,
  areConnected,
  peopleOfJob,
  connectedPeople,
  listOfWorker,
  listOfWorkerWithWholeJobs,
  listOfJob,
  countOfJob,
  countAccepted,
  setApplicationStatus,
  deleteOfJob,
  listApplications
};
