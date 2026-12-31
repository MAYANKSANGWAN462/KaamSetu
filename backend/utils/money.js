const { Refusal } = require('./answers');

/** The database keeps whole paise, the API speaks rupees. This is the only place that converts. */
function toPaise(rupees) {
  const paise = Math.round(Number(rupees) * 100);
  if (!Number.isSafeInteger(paise)) throw new Refusal(400, 'This amount is too large');
  return paise;
}

const toRupees = (paise) => paise / 100;

module.exports = { toPaise, toRupees };
