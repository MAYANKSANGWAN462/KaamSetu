const jwt = require('jsonwebtoken');
const { findUserById } = require('../models/User');
const { JWT_COOKIE_NAME } = require('../utils/generateToken');
const { refuse, sendError } = require('../utils/answers');

function extractToken(req) {
  const fromCookie = req.cookies && req.cookies[JWT_COOKIE_NAME];
  if (fromCookie) return fromCookie;
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.split(' ')[1];
  }
  return null;
}

const protect = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return refuse(res, 401, 'NOT_SIGNED_IN');
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await findUserById(decoded.id);

    if (!user) {
      return refuse(res, 401, 'LOGIN_PERSON_GONE');
    }

    if (user.isActive === false) {
      return refuse(res, 401, 'ACCOUNT_STOPPED');
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return refuse(res, 401, 'LOGIN_NOT_VALID');
    }
    if (error.name === 'TokenExpiredError') {
      return refuse(res, 401, 'LOGIN_EXPIRED');
    }
    // Not a 401: the website signs people out on that, and here only the database failed.
    return sendError(res, 'protect', error);
  }
};

/**
 * Attaches req.user when a valid token is present; never sends 401.
 */
const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      req.user = null;
      return next();
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await findUserById(decoded.id);
    req.user = user && user.isActive !== false ? user : null;
    next();
  } catch {
    req.user = null;
    next();
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return refuse(res, 403, 'ROLE_NOT_ALLOWED', { role: req.user.role });
  }
  next();
};

module.exports = {
  protect,
  optionalAuth,
  authorize,
  extractToken,
  JWT_COOKIE_NAME
};
