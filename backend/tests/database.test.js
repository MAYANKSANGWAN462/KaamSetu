/** The rules inside the database, tried without the server: wrong rows must be refused. */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { sql, close, removeTestPeople, missingId, serverSettings } = require('./helpers/database');
const { runScript } = require('./helpers/server');

const people = {};
let job;
let application;

/** Inserts one row and returns its ID. Column names come from this file only. */
async function add(table, row) {
  const names = Object.keys(row);
  const { rows } = await sql(
    `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
    Object.values(row)
  );
  return rows[0].id;
}

const refused = (action, rule) =>
  assert.rejects(action, (error) => {
    assert.equal(error.constraint ?? error.column, rule, error.message);
    return true;
  });

before(async () => {
  await removeTestPeople();
  for (const name of ['hirer', 'worker', 'other']) {
    people[name] = await add('users', { name: `Test ${name}`, email: `${name}@example.com` });
  }
  job = await add('jobs', { hirer_id: people.hirer, title: 'Wall', description: 'A wall' });
  application = await add('applications', { job_id: job, worker_id: people.worker, hirer_id: people.hirer });
});

after(async () => {
  await removeTestPeople();
  await close();
});

const user = (change) => () => add('users', { name: 'Ramesh', email: 'new@example.com', ...change });
const profile = (change) => () => add('worker_profiles', { user_id: people.other, ...change });
const newJob = (change) => () => add('jobs', { hirer_id: people.hirer, title: 'Wall', description: 'A wall', ...change });
const apply = (change) => () => add('applications', { worker_id: people.other, hirer_id: people.hirer, ...change });
const message = (change) => () => add('messages', { sender_id: people.hirer, receiver_id: people.worker, content: 'Hello', ...change });
const review = (change) => () => add('reviews', { reviewer_id: people.hirer, reviewee_id: people.worker, rating: 5, ...change });
const news = (change) => () =>
  add('notifications', { user_id: people.worker, actor_id: people.hirer, type: 'jobStarted', link: '/jobs/1', ...change });
const payment = (change) => () =>
  add('payments', { job_id: job, application_id: application, hirer_id: people.hirer, worker_id: people.worker, amount_paise: 100, ...change });

const WRONG = {
  users: [
    [user({ name: 'R' }), 'users_name_min'],
    [user({ name: 'R'.repeat(81) }), 'users_name_max'],
    [user({ name: null }), 'name'],
    [user({ email: 'no-email' }), 'users_email_format'],
    [user({ email: null }), 'users_email_required'],
    [user({ email: 'HIRER@example.com' }), 'users_email_unique'],
    [user({ phone: '12345' }), 'users_phone_format'],
    [user({ active_mode: 'boss' }), 'users_active_mode'],
    [user({ role: 'boss' }), 'users_role'],
    [user({ city: 'x'.repeat(121) }), 'users_place_text'],
    [user({ lat: 28.7 }), 'users_position_whole'],
    [user({ lat: 91, lng: 77 }), 'users_position_real'],
    [user({ closed_at: new Date(), is_active: false }), 'users_closed_empty']
  ],
  worker_profiles: [
    [profile({ user_id: missingId() }), 'worker_profiles_user_id_fkey'],
    [profile({ skills: Array(31).fill('x') }), 'worker_profiles_skills_max'],
    [profile({ bio: 'x'.repeat(501) }), 'worker_profiles_bio_max'],
    [profile({ years_of_experience: 51 }), 'worker_profiles_years'],
    [profile({ available_days: ['Someday'] }), 'worker_profiles_days'],
    [profile({ availability_note: 'x'.repeat(201) }), 'worker_profiles_note_max'],
    [profile({ wage_paise: -1 }), 'worker_profiles_wage'],
    [profile({ wage_unit: 'yearly' }), 'worker_profiles_wage_unit'],
    [profile({ address: 'x'.repeat(201) }), 'worker_profiles_address_max'],
    [profile({ lng: 77 }), 'worker_profiles_position_whole'],
    [profile({ lat: 28, lng: 181 }), 'worker_profiles_position_real'],
    [profile({ portfolio: Array(6).fill('x') }), 'worker_profiles_portfolio_max'],
    [profile({ rating_avg: 5.1 }), 'worker_profiles_rating']
  ],
  jobs: [
    [newJob({ hirer_id: missingId() }), 'jobs_hirer_id_fkey'],
    [newJob({ title: '' }), 'jobs_title_required'],
    [newJob({ title: 'x'.repeat(121) }), 'jobs_title_max'],
    [newJob({ description: '' }), 'jobs_description_required'],
    [newJob({ description: 'x'.repeat(501) }), 'jobs_description_max'],
    [newJob({ wage_paise: -1 }), 'jobs_wage'],
    [newJob({ wage_unit: 'yearly' }), 'jobs_wage_unit'],
    [newJob({ workers_required: 0 }), 'jobs_workers_required'],
    [newJob({ duration: 'x'.repeat(101) }), 'jobs_duration_max'],
    [newJob({ required_skills: Array(31).fill('x') }), 'jobs_skills_max'],
    [newJob({ address: 'x'.repeat(201) }), 'jobs_address_max'],
    [newJob({ lat: 28 }), 'jobs_position_whole'],
    [newJob({ lat: -91, lng: 77 }), 'jobs_position_real'],
    [newJob({ status: 'lost' }), 'jobs_status']
  ],
  applications: [
    [() => apply({ job_id: job, worker_id: people.worker })(), 'applications_job_worker_unique'],
    [() => apply({ worker_id: people.hirer })(), 'applications_two_people'],
    [apply({ status: 'lost' }), 'applications_status'],
    [apply({ job_id: missingId() }), 'applications_job_id_fkey']
  ],
  messages: [
    [() => message({ receiver_id: people.hirer })(), 'messages_two_people'],
    [message({ content: '' }), 'messages_content_required'],
    [message({ content: 'x'.repeat(5001) }), 'messages_content_max'],
    [async () => { const client_id = missingId(); await message({ client_id })(); await message({ client_id })(); }, 'messages_client_unique']
  ],
  notifications: [
    [() => news({ actor_id: people.worker })(), 'notifications_two_people'],
    [news({ type: '' }), 'notifications_type'],
    [news({ type: null }), 'type'],
    [news({ link: 'https://example.com' }), 'notifications_link'],
    [news({ '"values"': '[1]' }), 'notifications_values'],
    [async () => { await news({ group_key: 'chat' })(); await news({ group_key: 'chat' })(); }, 'notifications_group_unique']
  ],
  reviews: [
    [() => review({ reviewee_id: people.hirer })(), 'reviews_two_people'],
    [review({ rating: 0 }), 'reviews_rating'],
    [review({ rating: 6 }), 'reviews_rating'],
    [review({ comment: 'x'.repeat(2001) }), 'reviews_comment_max']
  ],
  payments: [
    [payment({ amount_paise: 0 }), 'payments_amount'],
    [payment({ amount_paise: null }), 'amount_paise'],
    [payment({ method: 'gold' }), 'payments_method'],
    [payment({ status: 'lost' }), 'payments_status'],
    [payment({ note: 'x'.repeat(301) }), 'payments_note_max']
  ]
};

for (const [table, attempts] of Object.entries(WRONG)) {
  test(`${table}: wrong rows are refused`, async () => {
    for (const [attempt, rule] of attempts) await refused(attempt, rule);
  });
}

test('one of each, and as many as allowed where there is no job', async () => {
  await profile({})();
  await refused(profile({}), 'worker_profiles_user_unique');

  await review({ job_id: job })();
  await refused(() => review({ job_id: job })(), 'reviews_job_people_unique');
  await review({})();
  await review({})();

  await payment({})();
  await refused(payment({}), 'payments_application_unique');

  await apply({})();
  await apply({})();
});

test('nothing vanishes by accident', async () => {
  const remove = (table, id) => sql(`DELETE FROM ${table} WHERE id = $1`, [id]);
  await assert.rejects(remove('users', people.hirer), { code: '23001' });
  await assert.rejects(remove('users', people.worker), { code: '23001' });
  await assert.rejects(remove('jobs', job), { code: '23001' });
  await assert.rejects(remove('applications', application), { code: '23001' });
});

test('made by the database itself: map point, chat ID and time of change', async () => {
  const id = await newJob({ lat: 28.7, lng: 77.1 })();
  const read = async () =>
    (await sql('SELECT ST_Y(geo::geometry) AS lat, ST_X(geo::geometry) AS lng, created_at, updated_at FROM jobs WHERE id = $1', [id])).rows[0];
  const first = await read();
  assert.deepEqual([first.lat, first.lng], [28.7, 77.1]);
  await sql("UPDATE jobs SET title = 'Other' WHERE id = $1", [id]);
  assert.ok((await read()).updated_at > first.updated_at);

  const { makeConversationId } = require('../utils/conversationId');
  for (const [from, to] of [['hirer', 'worker'], ['worker', 'hirer']]) {
    const sent = await message({ sender_id: people[from], receiver_id: people[to] })();
    const { rows } = await sql('SELECT conversation_id FROM messages WHERE id = $1', [sent]);
    assert.equal(rows[0].conversation_id, makeConversationId(people.hirer, people.worker));
  }
});

test('every table change can be taken back and applied again, and the server waits for them', async () => {
  const tables = async () =>
    (await sql(`SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns
                WHERE table_schema = 'public' ORDER BY table_name, ordinal_position`)).rows;
  const rules = async () =>
    (await sql(`SELECT conname, pg_get_constraintdef(oid) AS rule FROM pg_constraint
                WHERE connamespace = 'public'::regnamespace ORDER BY conname`)).rows;
  const before = [await tables(), await rules()];

  const count = require('fs').readdirSync(require('path').join(__dirname, '../db/migrations')).length;
  try {
    const one = await runScript('db/cli.js', ['rollback']);
    assert.match(one.output, /Taken back: 012_message_once/);

    const start = await runScript('server.js');
    assert.equal(start.code, 1);
    assert.match(start.output, /is missing 1 table change\(s\)\. Run: npm run db:migrate/);

    for (let i = 1; i < count; i += 1) {
      const back = await runScript('db/cli.js', ['rollback']);
      assert.equal(back.code, 0, back.output);
    }
    assert.equal((await tables()).filter((c) => ['users', 'jobs', 'payments'].includes(c.table_name)).length, 0);
  } finally {
    const again = await runScript('db/cli.js', ['migrate']);
    assert.equal(again.code, 0, again.output);
  }
  assert.deepEqual([await tables(), await rules()], before);
});

test('scripts name the database, never its address, and refuse the wrong one', async () => {
  const live = { DATABASE_URL: 'postgresql://someone:hidden-word@localhost:1/kaamsetu' };
  for (const command of ['reset', 'rollback', 'seed', 'migrate']) {
    const { code, output } = await runScript('db/cli.js', [command], live);
    assert.equal(code, 1);
    assert.match(output, /Database: kaamsetu\n/);
    assert.match(output, /"kaamsetu" does not end in _dev/);
    assert.doesNotMatch(output, /hidden-word|someone/);
  }
  // --live is only for migrate. It gets as far as the database, which does not exist here.
  assert.match((await runScript('db/cli.js', ['reset', '--live'], live)).output, /does not end in _dev/);
  assert.match((await runScript('db/cli.js', ['migrate', '--live'], live)).output, /PostgreSQL is not running/);

  const admin = await runScript('scripts/makeAdmin.js', ['a@example.com', 'Test-pass-2026'], live);
  assert.match(admin.output, /does not end in _dev/);
});

test('the server says clearly that it cannot reach the database', async () => {
  const { code, output } = await runScript('server.js', [], {
    DATABASE_URL: 'postgresql://someone:hidden-word@localhost:1/kaamsetu_dev'
  });
  assert.equal(code, 1);
  assert.match(output, /Cannot reach the database "kaamsetu_dev"/);
  assert.match(output, /Is PostgreSQL running\?/);
  assert.doesNotMatch(output, /hidden-word|someone/);
});

test('seed twice: test data once', async () => {
  await removeTestPeople();
  const count = async () => {
    const { rows } = await sql(`SELECT
      (SELECT count(*)::int FROM users) AS users, (SELECT count(*)::int FROM worker_profiles) AS profiles,
      (SELECT count(*)::int FROM jobs) AS jobs, (SELECT count(DISTINCT status)::int FROM jobs) AS statuses,
      (SELECT count(*)::int FROM applications) AS applications, (SELECT count(*)::int FROM messages) AS messages`);
    return rows[0];
  };
  const first = await runScript('db/cli.js', ['seed']);
  assert.equal(first.code, 0, first.output);
  assert.match(first.output, /hirer@example\.com/);
  const seeded = await count();
  assert.deepEqual(seeded, { users: 3, profiles: 2, jobs: 6, statuses: 5, applications: 7, messages: 56 });

  const second = await runScript('db/cli.js', ['seed']);
  assert.match(second.output, /already there/);
  assert.deepEqual(await count(), seeded);
});

test('admin scripts: same commands, and no password on the screen', async () => {
  await removeTestPeople();
  const email = 'boss@example.com';
  const [first, second] = ['First-pass-2026', 'Second-pass-2026'];
  const make = (...args) => runScript('scripts/makeAdmin.js', args);
  const verify = (...args) => runScript('scripts/verifyAdmin.js', args);

  assert.match((await make()).output, /Usage/);
  assert.match((await make(email)).output, /User not found\. Provide a password/);
  assert.match((await make(email, first, 'Boss')).output, new RegExp(`Database: ${require('../db/guard').databaseName(serverSettings.DATABASE_URL)}\\n.*Created admin account`));
  assert.match((await make(email, second)).output, /is now an admin/);

  const right = await verify(email, second);
  assert.match(right.output, /this password fits: ✅ YES/);
  const wrong = await verify(email, first);
  assert.match(wrong.output, /this password fits: ❌ NO/);
  assert.doesNotMatch(right.output + wrong.output, /pass-2026|\$2[aby]\$/);
  assert.match((await verify()).output, /Usage/);
  assert.match((await verify('nobody@example.com')).output, /No user found/);
});
