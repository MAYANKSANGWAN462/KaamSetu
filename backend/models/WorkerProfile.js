/** What a worker offers: work, pay, place, free days, pictures and rating. One per person. */
const { db } = require('../db');
const { rename, joined, part, position } = require('../db/rows');
const { isId } = require('../utils/ids');
const { toPaise, toRupees } = require('../utils/money');
const { likePattern } = require('../utils/helpers');
const { toUser } = require('./User');
const { distanceKm, withinReach, withPay, payRange, score } = require('./ranking');

const ALL = [
  'id', 'user_id', 'category', 'sub_category', 'skills', 'bio', 'years_of_experience', 'available_days',
  'availability_note', 'wage_paise', 'wage_unit', 'is_available', 'lat', 'lng', 'address', 'portfolio',
  'rating_avg', 'rating_count', 'created_at', 'updated_at'
];

const NAMES = {
  id: '_id',
  user_id: 'userId',
  category: 'category',
  sub_category: 'subCategory',
  skills: 'skills',
  bio: 'bio',
  years_of_experience: 'yearsOfExperience',
  is_available: 'isAvailable',
  portfolio: 'portfolio',
  created_at: 'createdAt',
  updated_at: 'updatedAt'
};

/** Table row to API answer. When the person was joined, `userId` holds their details. */
function toProfile(row) {
  if (!row) return null;
  const profile = rename(row, NAMES);
  if ('available_days' in row) profile.availability = { days: row.available_days, note: row.availability_note };
  if ('wage_paise' in row) profile.wage = { amount: toRupees(row.wage_paise), unit: row.wage_unit };
  if ('address' in row) profile.location = { ...position(row), address: row.address };
  if ('rating_avg' in row) profile.rating = { avg: row.rating_avg, count: row.rating_count };
  const person = part(row, 'person');
  if (person) profile.userId = toUser(person);
  return profile;
}

function toRow(fields) {
  const row = {};
  const same = {
    category: 'category', subCategory: 'sub_category', skills: 'skills', bio: 'bio', yearsOfExperience: 'years_of_experience'
  };
  for (const [name, column] of Object.entries(same)) if (fields[name] !== undefined) row[column] = fields[name];
  if (fields.availability) {
    row.available_days = fields.availability.days;
    row.availability_note = fields.availability.note;
  }
  if (fields.wage) {
    row.wage_paise = toPaise(fields.wage.amount);
    row.wage_unit = fields.wage.unit;
  }
  if (fields.location) Object.assign(row, fields.location);
  return row;
}

const withPerson = (personColumns) =>
  db('worker_profiles')
    .join('users as person', 'person.id', 'worker_profiles.user_id')
    .select(...ALL.map((c) => `worker_profiles.${c}`), ...joined('person', personColumns));

const findProfile = async (userId) =>
  isId(userId) ? toProfile(await db('worker_profiles').where({ user_id: userId }).first(ALL)) : null;

const findProfileWithPerson = async (userId, personColumns) =>
  isId(userId) ? toProfile(await withPerson(personColumns).where({ user_id: userId }).first()) : null;

/** Null when there is a profile already, also when a second tap made it a moment ago. */
async function createProfile(userId, fields) {
  const [row] = await db('worker_profiles')
    .insert({ user_id: userId, ...toRow(fields) })
    .onConflict('user_id')
    .ignore()
    .returning(ALL);
  return toProfile(row);
}

async function updateProfile(userId, fields) {
  const [row] = await db('worker_profiles').where({ user_id: userId }).update(toRow(fields)).returning(ALL);
  return toProfile(row);
}

async function setAvailability(userId, isAvailable) {
  const [row] = await db('worker_profiles').where({ user_id: userId }).update({ is_available: isAvailable }).returning(ALL);
  return toProfile(row);
}

/** Adds pictures at the end. The table itself refuses a sixth one. */
async function addPictures(userId, urls) {
  const [row] = await db('worker_profiles')
    .where({ user_id: userId })
    .update({ portfolio: db.raw('portfolio || ?::text[]', [urls]) })
    .returning(ALL);
  return toProfile(row);
}

/** Null when the profile has no such picture. */
async function removePicture(userId, url) {
  const [row] = await db('worker_profiles')
    .where({ user_id: userId })
    .whereRaw('?::text = ANY (portfolio)', [url])
    .update({ portfolio: db.raw('array_remove(portfolio, ?::text)', [url]) })
    .returning(ALL);
  return toProfile(row);
}

/* ─── Rating ─── */

/** Held until the transaction ends, so two reviews at the same moment are counted one after the other. */
const lockProfile = (userId, tx) => tx('worker_profiles').where({ user_id: userId }).forUpdate().first('id');

const refreshRating = (userId, tx) =>
  tx.raw(
    `UPDATE worker_profiles
     SET rating_avg = coalesce(r.average, 0), rating_count = r.number
     FROM (SELECT round(avg(rating), 1) AS average, count(*) AS number FROM reviews WHERE reviewee_id = ?) AS r
     WHERE user_id = ?`,
    [userId, userId]
  );

/* ─── Search ─── */

const LISTED_PERSON = ['id', 'name', 'lat', 'lng', 'city', 'area', 'profile_photo'];

const oldestFirst = [{ column: 'created_at' }, { column: 'id' }];
const freeFirst = { column: 'is_available', order: 'desc' };
const ORDERS = {
  distance: [{ column: 'distance_km', nulls: 'last' }, ...oldestFirst],
  wage: [{ column: 'wage_paise', order: 'desc' }, ...oldestFirst],
  rating: [{ column: 'rating_avg', order: 'desc' }, ...oldestFirst],
  recent: [{ column: 'created_at', order: 'desc' }, { column: 'id', order: 'desc' }],
  best: [{ column: 'smart_score', order: 'desc' }, ...oldestFirst]
};

/**
 * People who are free come first, busy ones after them.
 * Filters: category, isAvailable, city (spellings, any of them part of the address), notUserId, skill, here ({ lat, lng }), radiusKm, minRating,
 * minWage, maxWage. `sort` is a name from ORDERS; any other word means "best".
 */
async function searchProfiles(filters, sort, { limit, offset }) {
  const { category, isAvailable, city, notUserId, skill, here, radiusKm, minRating, minWage, maxWage } = filters;

  const matching = () => {
    const q = db('worker_profiles');
    if (category) q.where({ category });
    if (isAvailable !== undefined) q.where({ is_available: isAvailable });
    if (city) q.where((w) => city.forEach((name) => w.orWhereILike('address', likePattern(name))));
    if (notUserId) q.whereNot({ user_id: notUserId });
    if (skill) q.whereRaw('EXISTS (SELECT 1 FROM unnest(skills) AS skill WHERE skill ILIKE ?)', [likePattern(skill)]);
    return q;
  };
  const inReach = () => {
    const q = matching();
    if (here) withinReach(q, here, radiusKm);
    if (minRating !== undefined) q.where('rating_avg', '>=', minRating);
    withPay(q, minWage, maxWage);
    return q;
  };

  const [pay, [{ count }]] = await Promise.all([payRange(matching()), inReach().count()]);

  const measured = inReach().select(...ALL, { distance_km: distanceKm(here) }).as('measured');
  const scored = db
    .select('measured.*', { smart_score: score({ pay, km: radiusKm, lessPayIsBetter: true, rating: 'rating_avg' }) })
    .from(measured);
  const page = db
    .select('*')
    .from(scored.as('scored'))
    .orderBy([freeFirst, ...(Object.hasOwn(ORDERS, sort) ? ORDERS[sort] : ORDERS.best)])
    .limit(limit)
    .offset(offset);

  const rows = await page;
  const found = await db('users').whereIn('id', rows.map((r) => r.user_id)).select(LISTED_PERSON);
  const byId = new Map(found.map((p) => [p.id, toUser(p)]));
  return {
    total: count,
    workers: rows.map((row) => ({
      ...toProfile(row),
      userId: byId.get(row.user_id),
      distanceKm: row.distance_km,
      smartScore: row.smart_score
    }))
  };
}

/* ─── Admin ─── */

async function listProfiles({ limit, offset }) {
  const [rows, count] = await Promise.all([
    withPerson(['id', 'name', 'email', 'phone', 'is_active', 'created_at'])
      .orderBy([{ column: 'worker_profiles.created_at', order: 'desc' }, { column: 'worker_profiles.id', order: 'desc' }])
      .limit(limit)
      .offset(offset),
    countProfiles()
  ]);
  return { workers: rows.map(toProfile), total: count };
}

const countProfiles = async () => (await db('worker_profiles').count())[0].count;

module.exports = {
  toProfile,
  findProfile,
  findProfileWithPerson,
  createProfile,
  updateProfile,
  setAvailability,
  addPictures,
  removePicture,
  lockProfile,
  refreshRating,
  searchProfiles,
  listProfiles,
  countProfiles
};
