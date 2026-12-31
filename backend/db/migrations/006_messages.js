exports.up = (knex) =>
  knex.raw(`
    CREATE TABLE messages (
      id              uuid PRIMARY KEY DEFAULT uuidv7(),
      sender_id       uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
      receiver_id     uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
      -- The same formula as utils/conversationId.js, so a message cannot land in another chat.
      conversation_id text NOT NULL GENERATED ALWAYS AS
                        (least(sender_id, receiver_id)::text || '_' || greatest(sender_id, receiver_id)::text) STORED,
      content         text NOT NULL,
      is_read         boolean NOT NULL DEFAULT false,
      created_at      timestamptz NOT NULL DEFAULT now(),
      updated_at      timestamptz NOT NULL DEFAULT now(),

      CONSTRAINT messages_two_people       CHECK (sender_id <> receiver_id),
      CONSTRAINT messages_content_required CHECK (content <> ''),
      CONSTRAINT messages_content_max      CHECK (char_length(content) <= 5000)
    );

    CREATE INDEX messages_chat ON messages (conversation_id, created_at DESC, id DESC);
    CREATE INDEX messages_unread ON messages (receiver_id, is_read);
    CREATE INDEX messages_people ON messages (sender_id, receiver_id);

    CREATE TRIGGER messages_updated_at BEFORE UPDATE ON messages
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `);

exports.down = (knex) => knex.raw('DROP TABLE messages');
