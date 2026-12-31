const { explainDbError, describeForLog, isDbError } = require('./dbErrors');

/**
 * "No, because ...": thrown anywhere in a request, also inside a transaction, which is then
 * undone. `extra` is added to the answer.
 */
class Refusal extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/** The one ending of every controller's catch. The person never sees database text. */
function sendError(res, where, error) {
  if (error instanceof Refusal) {
    return res.status(error.status).json({ success: false, message: error.message, ...error.extra });
  }
  console.error(`[${where}]`, describeForLog(error));
  const known = explainDbError(error);
  if (known) return res.status(known.status).json({ success: false, message: known.message });
  return res.status(500).json({ success: false, message: 'Internal server error' });
}

module.exports = { Refusal, sendError, isDbError };
