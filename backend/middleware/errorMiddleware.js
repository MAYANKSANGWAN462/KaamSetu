const { Refusal, isDbError, refuse, sendError } = require('../utils/answers');

// Centralized error handling middleware
const errorMiddleware = (err, req, res, next) => {
  if (err instanceof Refusal || isDbError(err)) return sendError(res, 'request', err);

  console.error('Error:', err.message);
  console.error('Stack:', err.stack);

  // JWT errors
  if (err.name === 'JsonWebTokenError') return refuse(res, 401, 'LOGIN_NOT_VALID');
  if (err.name === 'TokenExpiredError') return refuse(res, 401, 'LOGIN_EXPIRED');

  // Photo uploads
  if (err.code === 'LIMIT_FILE_SIZE') return refuse(res, 400, 'PHOTO_TOO_LARGE');

  // Anything else, such as a request that is not JSON
  const statusCode = err.status || 500;
  return res.status(statusCode).json({
    success: false,
    code: statusCode < 500 ? 'BAD_REQUEST' : 'SERVER_ERROR',
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

module.exports = errorMiddleware;
