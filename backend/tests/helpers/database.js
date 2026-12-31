/** The only test file that talks to the database directly. The other tests use the API. */
const path = require('path');
const { randomUUID } = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '../../.env'), quiet: true });
const { Pool } = require('pg');
const { databaseName } = require('../../db/guard');

const address = process.env.TEST_DATABASE_URL;
if (!address) throw new Error('TEST_DATABASE_URL is missing. Add it to backend/.env (see README.md).');

// Tests erase everything in their database, so it must be one made for that.
const name = databaseName(address);
if (!/test.*_dev$/.test(name)) {
  throw new Error(`Tests erase their database, so its name must contain "test" and end in _dev. This one is "${name}".`);
}

let pool;
const sql = (text, values) => {
  if (!pool) pool = new Pool({ connectionString: address });
  return pool.query(text, values);
};

const serverSettings = { DATABASE_URL: address };

/** A correct ID that belongs to nothing. */
const missingId = () => randomUUID();

const expireLinks = (email) =>
  sql(
    `UPDATE users SET verification_expiry = now() - interval '1 second', reset_password_expiry = now() - interval '1 second'
     WHERE email = $1`,
    [email]
  );

/** Everything hangs on a person, so this empties all tables. */
const removeTestPeople = () => sql('TRUNCATE users CASCADE');

async function close() {
  if (pool) await pool.end();
  pool = null;
}

module.exports = { sql, serverSettings, missingId, expireLinks, removeTestPeople, close };
