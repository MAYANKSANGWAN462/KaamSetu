/**
 * npm run db:migrate    apply table changes (another name than *_dev needs: -- --live)
 * npm run db:rollback   take back the newest table change     (only *_dev)
 * npm run db:reset      erase everything, make empty tables   (only *_dev)
 * npm run db:seed       add people, jobs and chats to try     (only *_dev)
 *
 * Add "-- --test" to use TEST_DATABASE_URL instead of DATABASE_URL.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });

if (process.argv.includes('--test')) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { db, databaseName, missingMigrations } = require('./index');
const { requireDevDatabase, requireDevOrLive } = require('./guard');

const commands = {
  async migrate() {
    requireDevOrLive(databaseName);
    const [, files] = await db.migrate.latest();
    console.log(files.length ? `✅ Applied: ${files.join(', ')}` : '✅ Nothing to do. All tables are up to date.');
  },

  async rollback() {
    requireDevDatabase(databaseName);
    const [, files] = await db.migrate.down();
    console.log(files.length ? `✅ Taken back: ${files.join(', ')}` : '✅ Nothing to take back.');
  },

  async reset() {
    requireDevDatabase(databaseName);
    await db.migrate.rollback(undefined, true);
    const [, files] = await db.migrate.latest();
    console.log(`✅ Everything erased. ${files.length} table changes applied again. Add test data: npm run db:seed`);
  },

  async seed() {
    requireDevDatabase(databaseName);
    if ((await missingMigrations()).length) throw new Error('Tables are missing. Run first: npm run db:migrate');
    await require('../scripts/seedDev').seed();
  }
};

async function main() {
  const command = commands[process.argv[2]];
  if (!command) throw new Error(`Use one of: ${Object.keys(commands).join(', ')}`);
  console.log(`📁 Database: ${databaseName}`);
  await command();
}

main()
  .catch((error) => {
    console.error(`❌ ${error.code === 'ECONNREFUSED' ? 'PostgreSQL is not running. On the Mac: brew services start postgresql@18' : error.message}`);
    process.exitCode = 1;
  })
  .finally(() => db.destroy());
