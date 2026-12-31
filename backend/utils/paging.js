/** Reads ?page= and ?limit=. Anything that is not a number becomes the usual value. */
function readPage(query, { limit: usual, max = 1000 }) {
  const page = Math.min(1e6, Math.max(1, parseInt(query.page, 10) || 1));
  const limit = Math.min(max, Math.max(1, parseInt(query.limit, 10) || usual));
  return { page, limit, offset: (page - 1) * limit };
}

const totalPages = (total, limit) => Math.ceil(total / limit);

module.exports = { readPage, totalPages };
