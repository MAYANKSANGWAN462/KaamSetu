const User = require('../models/User');
const { findProfile, countProfiles } = require('../models/WorkerProfile');
const { removePerson, CLOSED_MESSAGE } = require('../models/closePerson');
const { toPublicUser, toAdminUser } = require('../utils/sanitizeUser');
const { hasInteraction } = require('../utils/interaction');
const { readPosition } = require('../utils/place');
const { readPage, totalPages } = require('../utils/paging');
const { refuse, sendError } = require('../utils/answers');
const { tellProfileChanged } = require('../utils/notify');

// GET /api/users — admin only
const getAllUsers = async (req, res) => {
  try {
    const paging = readPage(req.query, { limit: 20 });
    const { users, total } = await User.listUsers({}, paging);
    return res.json({
      success: true,
      data: users,
      page: paging.page,
      totalPages: totalPages(total, paging.limit),
      total
    });
  } catch (error) {
    return sendError(res, 'getAllUsers', error);
  }
};

// GET /api/users/:id — public (optionalAuth). Contact info is only revealed to
// the account owner, an admin, or a user with an existing interaction.
const getUserById = async (req, res) => {
  try {
    const user = await User.findUserById(req.params.id);
    if (!user) {
      return refuse(res, 404, 'USER_NOT_FOUND');
    }

    const requester = req.user || null;
    const includeContact =
      requester?._id === user._id ||
      requester?.role === 'admin' ||
      (requester ? await hasInteraction(requester._id, user._id) : false);

    return res.json({
      success: true,
      data: {
        ...toPublicUser(user, { includeContact }),
        workerProfile: await findProfile(user._id)
      }
    });
  } catch (error) {
    return sendError(res, 'getUserById', error);
  }
};

/** The fields an admin may change, out of whatever was sent. */
function readChanges(body) {
  const changes = {};
  if (body.name) changes.name = String(body.name).trim();
  if (body.phone !== undefined) changes.phone = body.phone;
  if (body.location && typeof body.location === 'object') {
    changes.location = {
      ...readPosition(body.location.lat, body.location.lng),
      city: String(body.location.city || '').trim().slice(0, 120),
      area: String(body.location.area || '').trim().slice(0, 120)
    };
  }
  if (typeof body.isActive === 'boolean') changes.isActive = body.isActive;
  // Admin can change role but NOT activeMode via this route
  if (['user', 'admin'].includes(body.role)) changes.role = body.role;
  return changes;
}

// PUT /api/users/:id — admin only
const updateUser = async (req, res) => {
  try {
    const user = await User.findUserById(req.params.id);
    const updated = user && (await User.updateUser(user._id, readChanges(req.body)));
    if (!updated) {
      return refuse(res, 404, 'USER_NOT_FOUND');
    }
    await tellProfileChanged(updated._id);
    return res.json({ success: true, data: toAdminUser(updated) });
  } catch (error) {
    return sendError(res, 'updateUser', error);
  }
};

// DELETE /api/users/:id — admin only
const deleteUser = async (req, res) => {
  try {
    const removed = await removePerson(req.params.id);
    if (!removed) {
      return refuse(res, 404, 'USER_NOT_FOUND');
    }
    return res.json({
      success: true,
      message: removed.closed ? CLOSED_MESSAGE : 'User deleted successfully'
    });
  } catch (error) {
    return sendError(res, 'deleteUser', error);
  }
};

// GET /api/users/stats — admin only
const getUserStats = async (req, res) => {
  try {
    const [people, workerProfilesCreated] = await Promise.all([User.countUsers(), countProfiles()]);
    return res.json({
      success: true,
      data: {
        totalUsers: people.total,
        workersCount: people.workers,
        hirersCount: people.hirers,
        activeUsers: people.active,
        workerProfilesCreated
      }
    });
  } catch (error) {
    return sendError(res, 'getUserStats', error);
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  getUserStats
};
