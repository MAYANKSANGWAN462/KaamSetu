/**
 * Promote an account to admin (creating it if it doesn't exist).
 *
 * Usage:
 *   node scripts/makeAdmin.js <email> [password] [name]
 *
 * - If the user exists, sets role='admin' (and resets the password when one is given).
 * - If the user doesn't exist, creates an admin account (password required).
 * - On a database whose name does not end in _dev, add --live to the command.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });
const { db, databaseName } = require('../db');
const { requireDevOrLive } = require('../db/guard');
const User = require('../models/User');
const { hashPassword } = require('../utils/password');
const { explainDbError, describeForLog } = require('../utils/dbErrors');

async function main() {
  const [emailArg, passwordArg, nameArg] = process.argv.slice(2).filter((a) => a !== '--live');
  const email = String(emailArg || '').toLowerCase().trim();
  if (!email) throw new Error('Usage: node scripts/makeAdmin.js <email> [password] [name]');

  console.log(`📁 Database: ${databaseName}`);
  requireDevOrLive(databaseName);

  const admin = { role: 'admin', isActive: true, isVerified: true };
  if (passwordArg) admin.passwordHash = await hashPassword(passwordArg);

  const user = await User.findUserByEmail(email);
  if (user) {
    await User.updateUser(user._id, admin);
    console.log(`✅ ${email} is now an admin.`);
    return;
  }
  if (!passwordArg) throw new Error('User not found. Provide a password to create a new admin account.');
  await User.createUser({ ...admin, email, name: nameArg || 'Administrator' });
  console.log(`✅ Created admin account: ${email}`);
}

main()
  .catch((error) => {
    console.error(`❌ ${explainDbError(error)?.message || describeForLog(error)}`);
    process.exitCode = 1;
  })
  .finally(() => db.destroy());
