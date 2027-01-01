const { explainDbError, describeForLog, isDbError } = require('./dbErrors');
const { errorMessage } = require('../constants/errors');

/**
 * "No, because ...": thrown anywhere in a request, also inside a transaction, which is then
 * undone. `code` is one from constants/errors.js. `values` fill in its sentence, anything else
 * is added to the answer.
 */
class Refusal extends Error {
  constructor(status, code, { values, ...extra } = {}) {
    super(errorMessage(code, values));
    Object.assign(this, { status, code, values, extra });
  }
}

const refusalBody = (code, values, extra) => ({
  success: false,
  code,
  message: errorMessage(code, values),
  ...(values ? { values } : {}),
  ...extra
});

/** The same answer without throwing, for checks at the start of a controller. */
const refuse = (res, status, code, values) => res.status(status).json(refusalBody(code, values));

/** The one ending of every controller's catch. The person never sees database text. */
function sendError(res, where, error) {
  if (error instanceof Refusal) {
    return res.status(error.status).json(refusalBody(error.code, error.values, error.extra));
  }
  console.error(`[${where}]`, describeForLog(error));
  const known = explainDbError(error);
  return known ? refuse(res, known.status, known.code) : refuse(res, 500, 'SERVER_ERROR');
}

module.exports = { Refusal, refusalBody, refuse, sendError, isDbError };
