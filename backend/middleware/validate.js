const { validationResult } = require('express-validator');
const { ERRORS } = require('../constants/errors');
const { refuse } = require('../utils/answers');

/**
 * Runs the express-validator chains attached to a route and rejects with the
 * first error. Without this, the validation chains are decorative — they collect
 * errors that nothing ever inspects.
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  const { msg } = errors.array()[0];
  const { code, values } = typeof msg === 'object' ? msg : { code: msg };
  // A check without its own code says "Invalid value"
  return refuse(res, 400, ERRORS[code] ? code : 'INVALID_VALUE', values);
};

module.exports = { validate };
