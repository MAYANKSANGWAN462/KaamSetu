/** Starts the real server.js on a free port, with fakes for the outside services. */
const net = require('net');
const path = require('path');
const { fork, execFile } = require('child_process');
const { serverSettings } = require('./database');

const backend = path.join(__dirname, '../..');

const SECRETS = {
  RAZORPAY_KEY_SECRET: 'test-razorpay-secret',
  RAZORPAY_WEBHOOK_SECRET: 'test-webhook-secret'
};

// Values set here win over backend/.env, so no real key reaches the test server.
const settings = {
  ...serverSettings,
  ...SECRETS,
  JWT_SECRET: 'test-login-secret',
  JWT_EXPIRE: '1h',
  FRONTEND_URL: 'http://localhost:3000',
  EMAIL_HOST: 'localhost',
  EMAIL_PORT: '1',
  EMAIL_USER: 'tests@example.com',
  EMAIL_PASS: 'test',
  GOOGLE_CLIENT_ID: 'test-google',
  GOOGLE_CLIENT_SECRET: 'test-google',
  CLOUDINARY_CLOUD_NAME: 'test',
  CLOUDINARY_API_KEY: 'test',
  CLOUDINARY_API_SECRET: 'test',
  RAZORPAY_KEY_ID: 'rzp_test_fake'
};

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

async function startServer({ strict = false, env = {} } = {}) {
  const port = await freePort();
  const child = fork(path.join(backend, 'server.js'), {
    cwd: backend,
    execArgv: ['--require', path.join(__dirname, 'fakes.js')],
    env: {
      ...process.env,
      ...settings,
      ...env,
      PORT: String(port),
      NODE_ENV: strict ? 'production' : 'development'
    },
    silent: true
  });

  let log = '';
  child.stdout.on('data', (d) => { log += d; });
  child.stderr.on('data', (d) => { log += d; });

  const sent = [];
  child.on('message', (m) => sent.push(m));

  const url = `http://localhost:${port}`;
  const giveUp = Date.now() + 30000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`The test server stopped:\n${log}`);
    if (Date.now() > giveUp) {
      child.kill('SIGKILL');
      throw new Error(`The test server did not start:\n${log}`);
    }
    try {
      if ((await fetch(`${url}/health`)).ok) break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  return {
    url,
    sent,
    log: () => log,
    stop: () =>
      new Promise((resolve) => {
        if (child.exitCode !== null) return resolve();
        child.once('exit', resolve);
        child.kill('SIGKILL');
      })
  };
}

/** Runs a file from backend/scripts the way the owner does. */
const runScript = (file, args = [], env = {}) =>
  new Promise((resolve) => {
    execFile(
      process.execPath,
      [path.join(backend, file), ...args],
      { cwd: backend, env: { ...process.env, ...settings, ...env } },
      (error, stdout, stderr) =>
        resolve({ code: error ? error.code : 0, output: `${stdout}${stderr}` })
    );
  });

module.exports = { startServer, runScript, SECRETS };
