/**
 * What both searches share: distance, and the mixed score of utils/helpers.js written in SQL,
 * so that PostgreSQL can sort and cut pages itself. tests/search.test.js compares the two.
 */
const { db } = require('../db');
const { wageBoundsFromAmounts } = require('../utils/helpers');
const { toRupees } = require('../utils/money');

const POINT = 'ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography';

/** Kilometres from `here` to the row. "false" measures on a round earth, like haversineDistance. */
const distanceKm = (here) =>
  here
    ? db.raw(`ST_Distance(geo, ${POINT}, false) / 1000`, [here.lng, here.lat])
    : db.raw('NULL::double precision');

/** Keeps rows inside the circle, and rows without a position: those are listed after the near ones. */
const withinReach = (query, here, km) =>
  query.where((q) => q.whereNull('geo').orWhereRaw(`ST_DWithin(geo, ${POINT}, ?, false)`, [here.lng, here.lat, km * 1000]));

/** Keeps rows whose pay, in rupees, is inside the wanted range. */
function withPay(query, min, max) {
  if (min !== undefined) query.whereRaw('wage_paise >= ?::float8 * 100', [min]);
  if (max !== undefined) query.whereRaw('wage_paise <= ?::float8 * 100', [max]);
  return query;
}

/** Lowest and highest pay of the matching rows, which the score compares each pay with. */
async function payRange(matching) {
  const [row] = await matching.min('wage_paise as low').max('wage_paise as high');
  const amounts = row.low == null ? [] : [toRupees(row.low), toRupees(row.high)];
  return wageBoundsFromAmounts(amounts);
}

/**
 * The score of a row that already has distance_km. Weights: distance 0.4, pay 0.25,
 * rating 0.25, newness 0.1. For workers less pay is better, for jobs more pay is.
 */
function score({ pay, km, lessPayIsBetter, rating }) {
  const payPart = '(wage_paise / 100.0 - ?::float8) / (?::float8 - ?::float8)';
  return db.raw(
    `0.4 * CASE WHEN distance_km IS NULL THEN 0.5 ELSE greatest(0, least(1, 1 - distance_km / ?::float8)) END
     + 0.25 * greatest(0, least(1, ${lessPayIsBetter ? `1 - ${payPart}` : payPart}))
     + 0.25 * greatest(0, least(1, ${rating} / 5.0))
     + 0.1 * greatest(0, least(1, 1 - extract(epoch FROM now() - created_at) / 2592000))`,
    [km, pay.min, pay.max, pay.min]
  );
}

module.exports = { distanceKm, withinReach, withPay, payRange, score };
