/** Small helpers the models share to turn table rows into API answers. */

/** { first_name: 'x' } with { first_name: 'firstName' } becomes { firstName: 'x' }. Missing columns are skipped. */
function rename(row, names) {
  const out = {};
  for (const [column, name] of Object.entries(names)) if (column in row) out[name] = row[column];
  return out;
}

/**
 * Columns of a joined table, marked with its name: joined('hirer', ['id']) is ['hirer.id as hirer__id'].
 * Spread it in select(...a, ...b): Knex reads only the first list and ignores the others.
 */
const joined = (table, columns) => columns.map((c) => `${table}.${c} as ${table}__${c}`);

/** Takes a joined table out of a row again. Null when nothing was joined. */
function part(row, table) {
  const start = `${table}__`;
  const out = {};
  for (const [key, value] of Object.entries(row)) if (key.startsWith(start)) out[key.slice(start.length)] = value;
  return out.id == null ? null : out;
}

/** A place without a position has no lat and lng at all, as the website expects. */
const position = (row) => (row.lat == null ? {} : { lat: row.lat, lng: row.lng });

module.exports = { rename, joined, part, position };
