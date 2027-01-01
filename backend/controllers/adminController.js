const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');
const { listProfiles, countProfiles } = require('../models/WorkerProfile');
const { listChatsWithoutText } = require('../models/Message');
const { removePerson, CLOSED_MESSAGE } = require('../models/closePerson');
const { signToken } = require('../utils/generateToken');
const { passwordMatches } = require('../utils/password');
const { toAdminUser } = require('../utils/sanitizeUser');
const { readPage, totalPages } = require('../utils/paging');
const { Refusal, refuse, sendError } = require('../utils/answers');
const { saveAndTell, tellProfileChanged } = require('../utils/notify');
const { tellApplicationStatus, tellJobStatus } = require('../utils/workNews');

/** One page of a list, as every admin table reads it. */
const sendPage = (res, data, total, { page, limit }) =>
  res.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: totalPages(total, limit) }
  });

const readAdminPage = (req) => readPage(req.query, { limit: 25, max: 100 });

/** A filter from the address bar. Undefined, so no filter, for nothing and for "all". */
const readStatus = (value) => (value && value !== 'all' ? String(value) : undefined);

/* ─── POST /api/admin/login ──────────────────────────────────
 * Separate admin entry point. Only accounts with role 'admin' may log in here.
 */
const adminLogin = async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const { password } = req.body;

    if (!email || !password) {
      return refuse(res, 400, 'LOGIN_MISSING');
    }

    const login = await User.findLoginByEmail(email);
    // Uniform message — do not reveal whether the email exists or the role.
    const denied = () =>
      refuse(res, 401, 'ADMIN_LOGIN_WRONG');

    if (login?.user.role !== 'admin') return denied();
    if (!login.user.isActive) {
      return refuse(res, 403, 'ADMIN_STOPPED');
    }
    if (!(await passwordMatches(password, login.passwordHash))) return denied();

    const user = await User.updateUser(login.user._id, { lastLogin: new Date() });

    // Bearer-only token — deliberately NOT set as the shared cookie so an admin
    // session never collides with a marketplace session in the same browser.
    return res.json({
      success: true,
      message: 'Admin login successful',
      token: signToken(user._id),
      data: toAdminUser(user)
    });
  } catch (error) {
    return sendError(res, 'adminLogin', error);
  }
};

/* ─── GET /api/admin/stats ──────────────────────────────────
 * Dashboard overview + analytics + system health.
 */
const getStats = async (req, res) => {
  try {
    const [people, jobs, totalWorkerPosts, recentUsers] = await Promise.all([
      User.countUsers(),
      Job.countJobs(),
      countProfiles(),
      User.listNewestUsers(5)
    ]);

    return res.json({
      success: true,
      data: {
        totalUsers: people.total,
        totalWorkers: people.workers,
        totalHirers: people.hirers,
        activeUsers: people.active,
        admins: people.admins,
        totalJobs: jobs.total,
        activeJobs: jobs.open,
        filledJobs: jobs.filled,
        totalWorkerPosts,
        recentRegistrations: people.recent,
        recentUsers,
        health: {
          db: 'connected', // the numbers above just came from it
          uptimeSeconds: Math.round(process.uptime()),
          nodeEnv: process.env.NODE_ENV || 'development'
        }
      }
    });
  } catch (error) {
    return sendError(res, 'getStats', error);
  }
};

/* ─── GET /api/admin/users ──────────────────────────────────
 * Optional filters: role, mode (worker|hirer), status (active|suspended), q (name/email).
 */
const MODES = { worker: 'worker', hirer: 'hirer', none: null };
const ACTIVE = { active: true, suspended: false };

const listUsers = async (req, res) => {
  try {
    const { role, mode, status, q } = req.query;
    const paging = readAdminPage(req);
    const { users, total } = await User.listUsers(
      {
        role: ['user', 'admin'].includes(role) ? role : undefined,
        mode: Object.hasOwn(MODES, mode) ? MODES[mode] : undefined,
        isActive: Object.hasOwn(ACTIVE, status) ? ACTIVE[status] : undefined,
        text: String(q || '').trim()
      },
      paging
    );
    return sendPage(res, users, total, paging);
  } catch (error) {
    return sendError(res, 'listUsers', error);
  }
};

/* ─── GET /api/admin/workers ────────────────────────────────── */
const listWorkers = async (req, res) => {
  try {
    const paging = readAdminPage(req);
    const { workers, total } = await listProfiles(paging);
    return sendPage(res, workers, total, paging);
  } catch (error) {
    return sendError(res, 'listWorkers', error);
  }
};

/* ─── GET /api/admin/jobs ───────────────────────────────────── */
const listJobs = async (req, res) => {
  try {
    const paging = readAdminPage(req);
    const { jobs, total } = await Job.listJobs(
      { status: readStatus(req.query.status), text: String(req.query.q || '').trim() },
      paging
    );
    return sendPage(res, jobs, total, paging);
  } catch (error) {
    return sendError(res, 'listJobs', error);
  }
};

/* ─── GET /api/admin/conversations ──────────────────────────
 * Metadata only — participant ids, message count, last activity. No content.
 */
const listConversations = async (req, res) => {
  try {
    const { limit } = readPage(req.query, { limit: 100, max: 200 });
    return res.json({ success: true, data: await listChatsWithoutText(limit) });
  } catch (error) {
    return sendError(res, 'listConversations', error);
  }
};

/* ─── PATCH /api/admin/users/:id/status ─────────────────────
 * Suspend / activate a user account. Admins cannot suspend themselves.
 */
const setUserStatus = async (req, res) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return refuse(res, 400, 'ADMIN_ACTIVE_MISSING');
    }
    if (req.params.id === req.user._id && !isActive) {
      return refuse(res, 400, 'ADMIN_CANNOT_STOP_SELF');
    }

    const found = await User.findUserById(req.params.id);
    const user = found && (await User.updateUser(found._id, { isActive }));
    if (!user) return refuse(res, 404, 'USER_NOT_FOUND');
    await tellProfileChanged(user._id);

    return res.json({
      success: true,
      message: isActive ? 'User activated' : 'User suspended',
      data: toAdminUser(user)
    });
  } catch (error) {
    return sendError(res, 'setUserStatus', error);
  }
};

/* ─── DELETE /api/admin/users/:id ─────────────────────────────
 * Erases a person without history, closes anyone else (models/closePerson.js).
 */
const deleteUser = async (req, res) => {
  try {
    if (req.params.id === req.user._id) {
      return refuse(res, 400, 'ADMIN_CANNOT_DELETE_SELF');
    }
    const removed = await removePerson(req.params.id);
    if (!removed) return refuse(res, 404, 'USER_NOT_FOUND');

    return res.json({
      success: true,
      message: removed.closed ? CLOSED_MESSAGE : 'User and all associated data deleted successfully'
    });
  } catch (error) {
    return sendError(res, 'deleteUser', error);
  }
};

/* ─── PATCH /api/admin/jobs/:id/status ──────────────────────
 * Moderate a job — admin can force any status for dispute resolution.
 */
const moderateJob = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['open', 'filled', 'in_progress', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return refuse(res, 400, 'STATUS_NOT_ONE_OF', { valid: validStatuses.join(', ') });
    }
    const jobId = await saveAndTell(async (tx, tell) => {
      const job = await Job.lockJob(req.params.id, tx);
      if (!job) throw new Refusal(404, 'JOB_NOT_FOUND');
      await Job.setJobStatus(job._id, status, tx);
      await tellJobStatus(tx, tell, job, status);
      return job._id;
    });
    return res.json({ success: true, message: `Job status set to ${status}`, data: { _id: jobId, status } });
  } catch (error) {
    return sendError(res, 'moderateJob', error);
  }
};

/* ─── GET /api/admin/applications ─────────────────────────
 * List all applications with optional filters for admin oversight.
 */
const listApplications = async (req, res) => {
  try {
    const paging = readAdminPage(req);
    const { applications, total } = await Application.listApplications(
      { status: readStatus(req.query.status), jobId: req.query.jobId },
      paging
    );
    return sendPage(res, applications, total, paging);
  } catch (error) {
    return sendError(res, 'listApplications', error);
  }
};

/* ─── PATCH /api/admin/applications/:id/status ────────────
 * Admin can force any application status for dispute resolution.
 */
const moderateApplication = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'accepted', 'rejected', 'withdrawn', 'abandoned'];
    if (!validStatuses.includes(status)) {
      return refuse(res, 400, 'STATUS_NOT_ONE_OF', { valid: validStatuses.join(', ') });
    }
    const found = await Application.findApplicationById(req.params.id);
    if (!found) return refuse(res, 404, 'APPLICATION_NOT_FOUND');
    const application = await saveAndTell(async (tx, tell) => {
      const job = found.jobId ? await Job.lockJob(found.jobId, tx, 'share') : null;
      const current = await Application.lockApplication(found._id, tx);
      if (!current) throw new Refusal(404, 'APPLICATION_NOT_FOUND');
      const changed = await Application.setApplicationStatus(current._id, status, tx);
      await tellApplicationStatus(tx, tell, current, job, status);
      return changed;
    });

    return res.json({ success: true, message: `Application status set to ${status}`, data: application });
  } catch (error) {
    return sendError(res, 'moderateApplication', error);
  }
};

module.exports = {
  adminLogin,
  getStats,
  listUsers,
  listWorkers,
  listJobs,
  listApplications,
  listConversations,
  setUserStatus,
  deleteUser,
  moderateJob,
  moderateApplication
};
