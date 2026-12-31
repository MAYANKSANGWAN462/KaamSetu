// Small letters only, as the database writes them. So two equal IDs are always equal text.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * True for something that can be an ID. Models answer "not found" for anything else,
 * so a mistyped or old address never reaches the database.
 */
const isId = (value) => typeof value === 'string' && UUID.test(value);

module.exports = { isId };
