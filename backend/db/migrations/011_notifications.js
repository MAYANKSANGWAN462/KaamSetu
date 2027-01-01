/** What the website tells a person under "News". Kept for 90 days (utils/cleanup.js). */
exports.up = (knex) =>
  knex.raw(`
    CREATE TABLE notifications (
      id         uuid PRIMARY KEY DEFAULT uuidv7(),
      user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      -- Who did it. The name is read from there, so a closed account also loses its name here.
      actor_id   uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      type       text NOT NULL,
      -- What the sentence needs, never the sentence itself: it depends on the reader's language.
      "values"   jsonb NOT NULL DEFAULT '{}',
      link       text NOT NULL,
      -- News with the same key replaces the older one, such as one line for each chat.
      group_key  text,
      read_at    timestamptz,
      -- Whole milliseconds, as JavaScript has them, so a page can start exactly after the last one.
      created_at timestamptz(3) NOT NULL DEFAULT now(),

      CONSTRAINT notifications_two_people CHECK (user_id <> actor_id),
      CONSTRAINT notifications_type       CHECK (type <> ''),
      CONSTRAINT notifications_values     CHECK (jsonb_typeof("values") = 'object'),
      CONSTRAINT notifications_link       CHECK (link LIKE '/%')
    );

    CREATE INDEX notifications_newest ON notifications (user_id, created_at DESC, id DESC);
    CREATE INDEX notifications_unread ON notifications (user_id) WHERE read_at IS NULL;
    CREATE INDEX notifications_actor ON notifications (actor_id);
    CREATE INDEX notifications_age ON notifications (created_at);
    CREATE UNIQUE INDEX notifications_group_unique ON notifications (user_id, group_key) WHERE group_key IS NOT NULL;
  `);

exports.down = (knex) => knex.raw('DROP TABLE notifications');
