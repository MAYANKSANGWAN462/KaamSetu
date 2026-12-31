/**
 * Shows the state of an admin account. Changes nothing.
 *
 * Usage:
 *   node scripts/verifyAdmin.js <email> [password]
 *
 * With a password, it says whether that password fits. The password is never shown.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });
const { db, databaseName } = require('../db');
const User = require('../models/User');
const { passwordMatches } = require('../utils/password');
const { describeForLog } = require('../utils/dbErrors');

const yesNo = (value) => (value ? '✅ YES' : '❌ NO');

async function main() {
  const [emailArg, password] = process.argv.slice(2);
  const email = String(emailArg || '').toLowerCase().trim();
  if (!email) throw new Error('Usage: node scripts/verifyAdmin.js <email> [password]');

  console.log(`📁 Database: ${databaseName}`);
  const login = await User.findLoginByEmail(email);
  if (!login) {
    console.log(`❌ No user found with email: ${email}`);
    console.log('   → Create one: node scripts/makeAdmin.js <email> <password> "<name>"');
    return;
  }

  const { user, passwordHash } = login;
  console.log(`✅ User found: ${user.email}`);
  console.log(`   role       : ${user.role}`);
  console.log(`   is active  : ${yesNo(user.isActive)}`);
  console.log(`   is verified: ${yesNo(user.isVerified)}`);
  console.log(`   has a password: ${yesNo(passwordHash)}`);
  if (password) console.log(`   this password fits: ${yesNo(await passwordMatches(password, passwordHash))}`);
  else console.log('   (add the password as a second value to check it)');
}

main()
  .catch((error) => {
    console.error(`❌ ${describeForLog(error)}`);
    process.exitCode = 1;
  })
  .finally(() => db.destroy());
