/**
 * People. Every query names its columns, because SQL hides nothing by itself:
 * password and link hashes leave this file only through findLogin.
 *
 * A closed account (see closePerson.js) counts as gone: no function here finds it.
 */
const { db } = require('../db');
const { rename, position } = require('../db/rows');
const { isId } = require('../utils/ids');
const { likePattern } = require('../utils/helpers');

const ACCOUNT = [
  'id', 'name', 'email', 'phone', 'google_id', 'profile_photo', 'is_verified', 'active_mode', 'language',
  'lat', 'lng', 'city', 'area', 'is_active', 'last_login', 'role', 'created_at', 'updated_at'
];

const NAMES = {
  id: '_id',
  name: 'name',
  profile_photo: 'profilePhoto',
  is_verified: 'isVerified',
  active_mode: 'activeMode',
  language: 'language',
  is_active: 'isActive',
  last_login: 'lastLogin',
  role: 'role',
  created_at: 'createdAt',
  updated_at: 'updatedAt'
};

/** Table row to API answer. Only the columns that were read appear. */
function toUser(row) {
  if (!row) return null;
  const user = rename(row, NAMES);
  if ('email' in row) user.email = row.email ?? '';
  if ('phone' in row) user.phone = row.phone ?? '';
  if (row.google_id) user.googleId = row.google_id;
  if ('city' in row) user.location = { ...position(row), city: row.city, area: row.area };
  return user;
}

/** The fields code may save, and their columns. `location` and `phone` are handled below. */
const COLUMNS = {
  name: 'name',
  email: 'email',
  passwordHash: 'password_hash',
  googleId: 'google_id',
  profilePhoto: 'profile_photo',
  isVerified: 'is_verified',
  verificationToken: 'verification_token',
  verificationExpiry: 'verification_expiry',
  resetPasswordToken: 'reset_password_token',
  resetPasswordExpiry: 'reset_password_expiry',
  activeMode: 'active_mode',
  language: 'language',
  isActive: 'is_active',
  lastLogin: 'last_login',
  role: 'role'
};

function toRow(fields) {
  const row = {};
  for (const [name, column] of Object.entries(COLUMNS)) if (fields[name] !== undefined) row[column] = fields[name];
  if (fields.phone !== undefined) row.phone = String(fields.phone || '').trim() || null;
  if (fields.location) {
    const { lat = null, lng = null, city = '', area = '' } = fields.location;
    Object.assign(row, { lat, lng, city, area });
  }
  return row;
}

const people = (conn = db) => conn('users').whereNull('closed_at');

async function createUser(fields) {
  const [row] = await db('users').insert(toRow(fields)).returning(ACCOUNT);
  return toUser(row);
}

async function findUserById(id) {
  if (!isId(id)) return null;
  return toUser(await people().where({ id }).first(ACCOUNT));
}

/** For signing in only: the person together with the password hash. */
async function findLogin(where) {
  const row = await people().where(where).first([...ACCOUNT, 'password_hash']);
  return row ? { user: toUser(row), passwordHash: row.password_hash } : null;
}
const findLoginByEmail = (email) => findLogin({ email });
const findLoginById = (id) => findLogin({ id });

const findUserByEmail = async (email) => toUser(await people().where({ email }).first(ACCOUNT));

/** True when the email, or the phone number if there is one, already belongs to an account. */
async function isEmailOrPhoneTaken(email, phone) {
  const row = await people()
    .where((q) => {
      q.where({ email });
      if (phone) q.orWhere({ phone });
    })
    .first('id');
  return Boolean(row);
}

/** The account linked to this Google ID, otherwise the one with the same email. */
async function findUserForGoogle(googleId, email) {
  const row = await people()
    .where((q) => q.where({ google_id: googleId }).orWhere({ email }))
    .orderByRaw('google_id = ? DESC NULLS LAST', [googleId])
    .first(ACCOUNT);
  return toUser(row);
}

async function updateUser(id, fields) {
  const row = toRow(fields);
  if (!Object.keys(row).length) return findUserById(id);
  const [saved] = await people().where({ id }).update(row).returning(ACCOUNT);
  return toUser(saved);
}

/** Uses up an email-check link. Null when the link is unknown or too old. */
async function useVerificationLink(tokenHash) {
  const [row] = await people()
    .where({ verification_token: tokenHash })
    .where('verification_expiry', '>=', new Date())
    .update({ is_verified: true, verification_token: null, verification_expiry: null })
    .returning('id');
  return row || null;
}

const hasResetLink = async (tokenHash) =>
  Boolean(
    await people()
      .where({ reset_password_token: tokenHash })
      .where('reset_password_expiry', '>=', new Date())
      .first('id')
  );

/** Uses up a reset link and saves the new password. Null when the link is unknown or too old. */
async function useResetLink(tokenHash, passwordHash) {
  const [row] = await people()
    .where({ reset_password_token: tokenHash })
    .where('reset_password_expiry', '>=', new Date())
    .update({ password_hash: passwordHash, reset_password_token: null, reset_password_expiry: null })
    .returning('id');
  return row || null;
}

/* ─── Admin ─── */

/** Filters: role, mode ('worker', 'hirer' or null for none), isActive, text (name or email). */
async function listUsers({ role, mode, isActive, text }, { limit, offset }) {
  const matching = () => {
    const q = people();
    if (role) q.where({ role });
    if (mode !== undefined) q.where({ active_mode: mode });
    if (isActive !== undefined) q.where({ is_active: isActive });
    if (text) q.where((w) => w.whereILike('name', likePattern(text)).orWhereILike('email', likePattern(text)));
    return q;
  };
  const [rows, [{ count }]] = await Promise.all([
    matching().select(ACCOUNT).orderBy([{ column: 'created_at', order: 'desc' }, { column: 'id', order: 'desc' }]).limit(limit).offset(offset),
    matching().count()
  ]);
  return { users: rows.map(toUser), total: count };
}

async function countUsers() {
  const [row] = await people().select(
    db.raw('count(*) AS total'),
    db.raw("count(*) FILTER (WHERE active_mode = 'worker') AS workers"),
    db.raw("count(*) FILTER (WHERE active_mode = 'hirer') AS hirers"),
    db.raw('count(*) FILTER (WHERE is_active) AS active'),
    db.raw("count(*) FILTER (WHERE role = 'admin') AS admins"),
    db.raw("count(*) FILTER (WHERE created_at >= now() - interval '7 days') AS recent")
  );
  return row;
}

const listNewestUsers = async (limit) =>
  (
    await people()
      .select('id', 'name', 'email', 'created_at', 'active_mode')
      .orderBy([{ column: 'created_at', order: 'desc' }, { column: 'id', order: 'desc' }])
      .limit(limit)
  ).map(toUser);

module.exports = {
  toUser,
  createUser,
  findUserById,
  findUserByEmail,
  findLoginByEmail,
  findLoginById,
  isEmailOrPhoneTaken,
  findUserForGoogle,
  updateUser,
  useVerificationLink,
  hasResetLink,
  useResetLink,
  listUsers,
  countUsers,
  listNewestUsers
};
