// Contact / identity fields that must not leak to the public.
const PRIVATE_KEYS = ['email', 'phone', 'googleId'];

/**
 * Public-facing projection. Strips PII (email/phone/googleId) unless the caller
 * explicitly has an interaction with this user (`includeContact`). City/area are
 * kept for locality display; precise coordinates are dropped.
 *
 * Password and link hashes need no stripping: models/User.js never hands them out.
 */
function toPublicUser(user, { includeContact = false } = {}) {
  if (!user) return null;
  const shown = { ...user };
  delete shown.language; // only its owner needs it
  if (!includeContact) PRIVATE_KEYS.forEach((key) => delete shown[key]);
  if (shown.location) shown.location = { city: shown.location.city, area: shown.location.area };
  return shown;
}

/** Admin answers about one person carry the ID twice. Kept, so that nothing changes for the website. */
const toAdminUser = (user) => ({ ...user, id: user._id });

module.exports = { toPublicUser, toAdminUser };
