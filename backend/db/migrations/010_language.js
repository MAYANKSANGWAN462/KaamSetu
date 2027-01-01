/** The language a person reads, for emails and for a new phone. Empty until they choose one. */
exports.up = (knex) =>
  knex.raw(`
    ALTER TABLE users
      ADD COLUMN language text,
      ADD CONSTRAINT users_language CHECK (language IN ('en', 'hi', 'pa', 'bn', 'ta', 'mr', 'te', 'gu', 'kn', 'ml', 'or'));
  `);

exports.down = (knex) => knex.raw('ALTER TABLE users DROP COLUMN language');
