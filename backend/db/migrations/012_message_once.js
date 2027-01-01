/**
 * The sender's own ID for a message. When the internet breaks before the answer arrives, the
 * website sends the message again with the same ID, and it is saved only once.
 */
exports.up = (knex) =>
  knex.raw(`
    ALTER TABLE messages ADD COLUMN client_id uuid;
    CREATE UNIQUE INDEX messages_client_unique ON messages (sender_id, client_id) WHERE client_id IS NOT NULL;
  `);

exports.down = (knex) => knex.raw('ALTER TABLE messages DROP COLUMN client_id');
