const bcrypt = require('bcryptjs');

/** Every new or changed password goes through here. Nothing else in the project hashes. */
const hashPassword = (plain) => bcrypt.hash(String(plain), 12);

/** False when the account has no password, as with Google accounts. */
async function passwordMatches(plain, hash) {
  if (!hash) return false;
  return bcrypt.compare(String(plain), hash);
}

module.exports = { hashPassword, passwordMatches };
