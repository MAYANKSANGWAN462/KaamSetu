const { Refusal } = require('./answers');

/**
 * Reads ?as=worker or ?as=hirer. Everyone can be both, so a list that differs for the two
 * must say which one it wants. What the person chose on their home screen plays no part.
 */
function readSide(value) {
  if (value === 'worker' || value === 'hirer') return value;
  throw new Refusal(400, 'Add ?as=worker or ?as=hirer');
}

module.exports = { readSide };
