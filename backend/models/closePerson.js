/**
 * Removing a person. Someone without any history is erased. Someone with jobs, applications,
 * messages, reviews or payments is closed instead: everything that identifies them goes, and
 * the history stays for the people they worked with.
 */
const { db } = require('../db');
const { isId } = require('../utils/ids');
const { deletePictures } = require('../config/cloudinary');

const CLOSED_NAME = 'Closed account';

const HISTORY = [
  ['jobs', ['hirer_id']],
  ['applications', ['worker_id', 'hirer_id']],
  ['messages', ['sender_id', 'receiver_id']],
  ['reviews', ['reviewer_id', 'reviewee_id']],
  ['payments', ['hirer_id', 'worker_id']]
];

async function hasHistory(id, tx) {
  for (const [table, columns] of HISTORY) {
    const found = await tx(table)
      .where((q) => columns.forEach((column) => q.orWhere(column, id)))
      .first('id');
    if (found) return true;
  }
  return false;
}

/** Null when there is no such person, otherwise { closed }: true for closed, false for erased. */
async function removePerson(id) {
  if (!isId(id)) return null;
  const done = await db.transaction(async (tx) => {
    const person = await tx('users').where({ id }).whereNull('closed_at').forUpdate().first('id', 'profile_photo');
    if (!person) return null;
    const profile = await tx('worker_profiles').where({ user_id: id }).first('portfolio');
    const pictures = [person.profile_photo, ...(profile?.portfolio || [])].filter(Boolean);

    if (!(await hasHistory(id, tx))) {
      await tx('users').where({ id }).delete(); // the worker profile goes with it
      return { closed: false, pictures };
    }

    await tx('worker_profiles').where({ user_id: id }).delete();
    const unfinished = ['open', 'filled', 'in_progress'];
    // Nobody may apply to, or accept, a person who is gone.
    await tx('applications')
      .where({ worker_id: id })
      .where((q) =>
        q.where({ status: 'pending' }).orWhere((w) =>
          w.where({ status: 'accepted' }).whereIn('job_id', tx('jobs').select('id').whereIn('status', unfinished))
        )
      )
      .update({ status: 'withdrawn' });
    await tx('jobs').where({ hirer_id: id }).whereIn('status', unfinished).update({ status: 'cancelled' });

    await tx('users').where({ id }).update({
      name: CLOSED_NAME,
      email: null,
      phone: null,
      password_hash: null,
      google_id: null,
      profile_photo: '',
      verification_token: null,
      verification_expiry: null,
      reset_password_token: null,
      reset_password_expiry: null,
      lat: null,
      lng: null,
      city: '',
      area: '',
      role: 'user',
      is_active: false,
      closed_at: tx.fn.now()
    });
    return { closed: true, pictures };
  });
  if (!done) return null;
  await deletePictures(done.pictures);
  return { closed: done.closed };
}

/** What the admin reads after closing someone. */
const CLOSED_MESSAGE =
  'This person has past work, so the account was closed. Their name, phone, email and photo were removed. ' +
  'The work and payment records stay.';

module.exports = { removePerson, CLOSED_MESSAGE };
