/**
 * People, jobs and a chat to try the website with. Started by `npm run db:seed`, which
 * refuses any database whose name does not end in _dev. These people are invented.
 */
const { db } = require('../db');
const { hashPassword } = require('../utils/password');
const { toPaise } = require('../utils/money');

const PASSWORD = 'Try-KaamSetu-2026';
const HIRER = 'hirer@example.com';
const MASON = 'mason@example.com';
const PAINTER = 'painter@example.com';

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60 * 1000);
const DAY = 24 * 60;

const CHAT = [
  ['hirer', 'Namaste, I saw your application for the garden wall.'],
  ['mason', 'Namaste. Yes, I can do it.'],
  ['hirer', 'Have you built walls like this before?'],
  ['mason', 'Many times. The last one was in Rohini.'],
  ['hirer', 'Good. How many days will it take?'],
  ['mason', 'Three days if the bricks are there.'],
  ['hirer', 'The bricks come tomorrow morning.'],
  ['mason', 'Then I can start tomorrow.'],
  ['hirer', 'What time do you come?'],
  ['mason', 'At 8 in the morning.'],
  ['hirer', 'Do you bring your own tools?'],
  ['mason', 'Yes, I have all tools. Please keep water ready.'],
  ['hirer', 'There is a tap in the garden.'],
  ['mason', 'Very good.']
];

async function addPeople(tx) {
  const password_hash = await hashPassword(PASSWORD);
  const person = (fields) => ({ password_hash, is_verified: true, ...fields });
  const rows = await tx('users')
    .insert([
      person({ name: 'Anita Sharma', email: HIRER, phone: '9000000001', active_mode: 'hirer', lat: 28.7041, lng: 77.1025, city: 'Delhi', area: 'Rohini' }),
      person({ name: 'Ramesh Kumar', email: MASON, phone: '9000000002', active_mode: 'worker', lat: 28.7196, lng: 77.1066, city: 'Delhi', area: 'Rohini' }),
      person({ name: 'Sunita Devi', email: PAINTER, phone: '9000000003', active_mode: 'worker', lat: 28.6692, lng: 77.4538, city: 'Ghaziabad', area: 'Raj Nagar' })
    ])
    .returning('id');
  const [hirer, mason, painter] = rows.map((r) => r.id);

  await tx('worker_profiles').insert([
    {
      user_id: mason, category: 'Mason', skills: ['Brick walls', 'Plaster'], bio: 'Ten years of walls and plaster work.',
      years_of_experience: 10, available_days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      wage_paise: toPaise(900), wage_unit: 'daily', lat: 28.7196, lng: 77.1066, address: 'Rohini, Delhi'
    },
    {
      user_id: painter, category: 'Painter', skills: ['Wall paint', 'Doors'], bio: 'Clean painting, inside and outside.',
      years_of_experience: 6, available_days: ['Saturday', 'Sunday'],
      wage_paise: toPaise(750), wage_unit: 'daily', lat: 28.6692, lng: 77.4538, address: 'Raj Nagar, Ghaziabad'
    }
  ]);
  return { hirer, mason, painter };
}

/** One job in every status, with the applications that belong to it. */
async function addJobs(tx, { hirer, mason, painter }) {
  const jobs = [
    { title: 'Paint two rooms', category: 'Painter', status: 'open', wage: 800, workers: 2, applicants: [[painter, 'pending'], [mason, 'pending']] },
    { title: 'Repair the boundary wall', category: 'Mason', status: 'open', wage: 950, applicants: [] },
    { title: 'Build a garden wall', category: 'Mason', status: 'filled', wage: 900, applicants: [[mason, 'accepted'], [painter, 'rejected']] },
    { title: 'Plaster the kitchen', category: 'Mason', status: 'in_progress', wage: 1000, applicants: [[mason, 'accepted']] },
    { title: 'Paint the front door', category: 'Painter', status: 'completed', wage: 700, applicants: [[painter, 'accepted']] },
    { title: 'Paint the roof', category: 'Painter', status: 'cancelled', wage: 650, applicants: [[painter, 'withdrawn']] }
  ];
  for (const [i, job] of jobs.entries()) {
    const created_at = minutesAgo((i + 1) * DAY);
    const [{ id }] = await tx('jobs')
      .insert({
        hirer_id: hirer, title: job.title, category: job.category, description: `${job.title}. Tea and lunch are given.`,
        wage_paise: toPaise(job.wage), workers_required: job.workers || 1, duration: '1-3 days',
        lat: 28.7041, lng: 77.1025, address: 'Rohini, Delhi', status: job.status, created_at
      })
      .returning('id');
    for (const [worker_id, status] of job.applicants) {
      await tx('applications').insert({ job_id: id, worker_id, hirer_id: hirer, status, created_at });
    }
  }
}

/** Long enough to scroll. The last messages of the mason are still unread. */
async function addChat(tx, people) {
  const repeats = 4;
  const count = CHAT.length * repeats;
  const messages = Array.from({ length: count }, (_, i) => {
    const [from, content] = CHAT[i % CHAT.length];
    return {
      sender_id: people[from],
      receiver_id: people[from === 'hirer' ? 'mason' : 'hirer'],
      content,
      is_read: i < count - 3,
      created_at: minutesAgo((count - i) * 7)
    };
  });
  await tx('messages').insert(messages);
}

async function seed() {
  if (await db('users').where({ email: HIRER }).first('id')) {
    console.log('✅ The test data is already there. To start again: npm run db:reset, then npm run db:seed');
  } else {
    await db.transaction(async (tx) => {
      const people = await addPeople(tx);
      await addJobs(tx, people);
      await addChat(tx, people);
    });
    console.log('✅ Added 1 hirer, 2 workers, 6 jobs and a chat.');
  }
  console.log(`\nSign in with one of these. The password is always: ${PASSWORD}`);
  console.log(`   Hirer  : ${HIRER}`);
  console.log(`   Mason  : ${MASON}`);
  console.log(`   Painter: ${PAINTER}`);
}

module.exports = { seed };
