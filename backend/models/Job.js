/** Jobs posted by hirers. */
const { db } = require('../db');
const { rename, joined, part, position } = require('../db/rows');
const { isId } = require('../utils/ids');
const { toPaise, toRupees } = require('../utils/money');
const { likePattern } = require('../utils/helpers');
const { toUser } = require('./User');
const { distanceKm, withinReach, withPay, payRange, score } = require('./ranking');

const ALL = [
  'id', 'hirer_id', 'title', 'category', 'description', 'wage_paise', 'wage_unit', 'workers_required', 'duration',
  'required_skills', 'lat', 'lng', 'address', 'status', 'start_date', 'created_at', 'updated_at'
];

const NAMES = {
  id: '_id',
  hirer_id: 'hirerId',
  title: 'title',
  category: 'category',
  description: 'description',
  workers_required: 'workersRequired',
  duration: 'duration',
  required_skills: 'requiredSkills',
  status: 'status',
  start_date: 'startDate',
  created_at: 'createdAt',
  updated_at: 'updatedAt'
};

/** Table row to API answer. When the hirer was joined, `hirerId` holds their details. */
function toJob(row) {
  if (!row) return null;
  const job = rename(row, NAMES);
  if ('wage_paise' in row) job.wage = { amount: toRupees(row.wage_paise), unit: row.wage_unit };
  if ('address' in row) job.location = { ...position(row), address: row.address };
  const hirer = part(row, 'hirer');
  if (hirer) job.hirerId = toUser(hirer);
  return job;
}

/** The fields code may save. The owner and the status have their own functions. */
function toRow(fields) {
  const row = {};
  const same = {
    title: 'title', category: 'category', description: 'description', workersRequired: 'workers_required',
    duration: 'duration', requiredSkills: 'required_skills', startDate: 'start_date'
  };
  for (const [name, column] of Object.entries(same)) if (fields[name] !== undefined) row[column] = fields[name];
  if (fields.wage) {
    row.wage_paise = toPaise(fields.wage.amount);
    row.wage_unit = fields.wage.unit;
  }
  if (fields.location) Object.assign(row, fields.location);
  return row;
}

const newestFirst = [{ column: 'created_at', order: 'desc' }, { column: 'id', order: 'desc' }];
const jobs = (conn = db) => conn('jobs');

const withHirer = (hirerColumns) =>
  db('jobs')
    .join('users as hirer', 'hirer.id', 'jobs.hirer_id')
    .select(...ALL.map((c) => `jobs.${c}`), ...joined('hirer', hirerColumns));

async function createJob(hirerId, fields) {
  const [row] = await jobs().insert({ hirer_id: hirerId, ...toRow(fields) }).returning(ALL);
  return toJob(row);
}

const findJobById = async (id) => (isId(id) ? toJob(await jobs().where({ id }).first(ALL)) : null);

const findJobWithHirer = async (id) =>
  isId(id)
    ? toJob(await withHirer(['id', 'name', 'email', 'phone', 'lat', 'lng', 'city', 'area', 'profile_photo']).where('jobs.id', id).first())
    : null;

/**
 * Reads a job and holds it until the transaction ends. "update" waits for everyone else and is
 * for changes. "share" only stops others from changing or deleting the job meanwhile.
 */
async function lockJob(id, tx, how = 'update') {
  if (!isId(id)) return null;
  const query = jobs(tx).where({ id });
  return toJob(await (how === 'share' ? query.forShare() : query.forUpdate()).first(ALL));
}

/** The hirer's jobs with the number of applications for each. */
async function listJobsOfHirer(hirerId) {
  const rows = await jobs()
    .where({ hirer_id: hirerId })
    .select(...ALL, {
      application_count: db('applications').count().whereRaw('applications.job_id = jobs.id')
    })
    .orderBy(newestFirst);
  return rows.map((row) => ({ ...toJob(row), applicationCount: row.application_count }));
}

/** Null when the job is not open any more. */
async function updateOpenJob(id, fields) {
  const row = toRow(fields);
  if (!Object.keys(row).length) return findJobById(id);
  const [saved] = await jobs().where({ id, status: 'open' }).update(row).returning(ALL);
  return toJob(saved);
}

/** Moves a job from one status to another. False when someone else moved it first. */
const moveJob = async (id, from, to) => (await jobs().where({ id, status: from }).update({ status: to })) === 1;

const setJobStatus = (id, status, conn) => jobs(conn).where({ id }).update({ status });

const deleteJob = (id, tx) => jobs(tx).where({ id }).delete();

/* ─── Search ─── */

const ORDERS = {
  recent: newestFirst,
  distance: [{ column: 'distance_km', nulls: 'last' }, ...newestFirst],
  wage: [{ column: 'wage_paise', order: 'desc' }, ...newestFirst]
};

/**
 * Filters: text (title or description), category, status, notHirerId, here ({ lat, lng }),
 * radiusKm, minWage, maxWage. `sort` is a name from ORDERS; any other word means "recent".
 */
async function searchJobs(filters, sort, { limit, offset }) {
  const { text, category, status, notHirerId, here, radiusKm, minWage, maxWage } = filters;

  const matching = () => {
    const q = db('jobs').where({ status });
    if (category) q.where({ category });
    if (notHirerId) q.whereNot({ hirer_id: notHirerId });
    if (text) q.where((w) => w.whereILike('title', likePattern(text)).orWhereILike('description', likePattern(text)));
    return q;
  };
  const inReach = () => {
    const q = matching();
    if (here) withinReach(q, here, radiusKm);
    return withPay(q, minWage, maxWage);
  };

  const [pay, [{ count }]] = await Promise.all([payRange(matching()), inReach().count()]);

  const measured = inReach().select(...ALL, { distance_km: distanceKm(here) }).as('measured');
  const rows = await db
    // Jobs have no rating, so that part of the score is 0.
    .select('measured.*', { smart_score: score({ pay, km: radiusKm, lessPayIsBetter: false, rating: '0' }) })
    .from(measured)
    .orderBy(Object.hasOwn(ORDERS, sort) ? ORDERS[sort] : ORDERS.recent)
    .limit(limit)
    .offset(offset);

  const found = await db('users')
    .whereIn('id', rows.map((r) => r.hirer_id))
    .select('id', 'name', 'lat', 'lng', 'city', 'area', 'profile_photo');
  const byId = new Map(found.map((p) => [p.id, toUser(p)]));
  return {
    total: count,
    jobs: rows.map((row) => {
      const job = toJob(row);
      return {
        ...job,
        hirerId: byId.get(row.hirer_id),
        distanceKm: row.distance_km,
        smartScore: row.smart_score,
        wageValue: job.wage.amount
      };
    })
  };
}

/* ─── Admin ─── */

async function listJobs({ status, text }, { limit, offset }) {
  const narrow = (q) => {
    if (status) q.where('jobs.status', status);
    if (text) q.whereILike('jobs.title', likePattern(text));
    return q;
  };
  const [rows, [{ count }]] = await Promise.all([
    narrow(withHirer(['id', 'name', 'email']))
      .orderBy([{ column: 'jobs.created_at', order: 'desc' }, { column: 'jobs.id', order: 'desc' }])
      .limit(limit)
      .offset(offset),
    narrow(db('jobs')).count()
  ]);
  return { jobs: rows.map(toJob), total: count };
}

async function countJobs() {
  const [row] = await jobs().select(
    db.raw('count(*) AS total'),
    db.raw("count(*) FILTER (WHERE status = 'open') AS open"),
    db.raw("count(*) FILTER (WHERE status = 'filled') AS filled")
  );
  return row;
}

module.exports = {
  ALL_JOB_COLUMNS: ALL,
  toJob,
  createJob,
  findJobById,
  findJobWithHirer,
  lockJob,
  listJobsOfHirer,
  updateOpenJob,
  moveJob,
  setJobStatus,
  deleteJob,
  searchJobs,
  listJobs,
  countJobs
};
