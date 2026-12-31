/**
 * The only connection to PostgreSQL. Models use `db`. When one action changes several
 * rows, a controller opens `db.transaction(async (tx) => { ... })` and passes `tx` on.
 */
const fs = require('fs');
const path = require('path');
const knex = require('knex');
const { types } = require('pg');
const { databaseName } = require('./guard');

// PostgreSQL sends these two as text, because they can be larger than a JavaScript number.
// Ours cannot: amounts are checked in utils/money.js, the rest are counts and averages.
types.setTypeParser(types.builtins.INT8, Number);
types.setTypeParser(types.builtins.NUMERIC, Number);

const address = process.env.DATABASE_URL;
if (!address) {
  console.error('❌ DATABASE_URL is missing. Add it to backend/.env (see README.md).');
  process.exit(1);
}

const name = databaseName(address);
const migrations = { directory: path.join(__dirname, 'migrations'), loadExtensions: ['.js'] };

const db = knex({
  client: 'pg',
  connection: { connectionString: address, connectionTimeoutMillis: 5000 },
  // min 0: a connection that PostgreSQL closed is dropped, and the next request opens a new one.
  pool: { min: 0, max: 10 },
  acquireConnectionTimeout: 10000,
  // Without this, an error message repeats the values of the query, such as an email.
  compileSqlOnError: false,
  // Knex would print a long error trace for every request while the database is away.
  log: { warn: (message) => console.warn('[database]', String(message).split('\n')[0]) },
  migrations
});

/** Files in db/migrations that this database does not have yet. Only reads. */
async function missingMigrations() {
  const files = fs.readdirSync(migrations.directory).filter((f) => f.endsWith('.js')).sort();
  const { rows } = await db.raw("SELECT to_regclass('knex_migrations') IS NOT NULL AS found");
  const done = rows[0].found ? await db('knex_migrations').pluck('name') : [];
  return files.filter((f) => !done.includes(f));
}

/** Throws a clear message when the website cannot work with this database. */
async function checkDatabase() {
  let missing;
  try {
    missing = await missingMigrations();
  } catch (error) {
    throw new Error(
      `Cannot reach the database "${name}" (${error.code || error.name}). ` +
        'Is PostgreSQL running? On the Mac: brew services start postgresql@18'
    );
  }
  if (missing.length) {
    throw new Error(
      `The database "${name}" is missing ${missing.length} table change(s). Run: npm run db:migrate`
    );
  }
}

module.exports = { db, databaseName: name, checkDatabase, missingMigrations };
