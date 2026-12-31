exports.up = (knex) =>
  knex.raw(`
    CREATE TABLE users (
      id                    uuid PRIMARY KEY DEFAULT uuidv7(),
      name                  text NOT NULL,
      email                 text,
      phone                 text,
      password_hash         text,
      google_id             text,
      profile_photo         text NOT NULL DEFAULT '',
      is_verified           boolean NOT NULL DEFAULT false,
      verification_token    text,
      verification_expiry   timestamptz,
      reset_password_token  text,
      reset_password_expiry timestamptz,
      active_mode           text,
      lat                   double precision,
      lng                   double precision,
      city                  text NOT NULL DEFAULT '',
      area                  text NOT NULL DEFAULT '',
      is_active             boolean NOT NULL DEFAULT true,
      last_login            timestamptz,
      role                  text NOT NULL DEFAULT 'user',
      closed_at             timestamptz,
      created_at            timestamptz NOT NULL DEFAULT now(),
      updated_at            timestamptz NOT NULL DEFAULT now(),

      CONSTRAINT users_name_min       CHECK (char_length(name) >= 2),
      CONSTRAINT users_name_max       CHECK (char_length(name) <= 80),
      CONSTRAINT users_email_format   CHECK (email ~ '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}$'),
      CONSTRAINT users_email_required CHECK (email IS NOT NULL OR closed_at IS NOT NULL),
      CONSTRAINT users_phone_format   CHECK (phone ~ '^[0-9]{10}$'),
      CONSTRAINT users_active_mode    CHECK (active_mode IN ('worker', 'hirer')),
      CONSTRAINT users_role           CHECK (role IN ('user', 'admin')),
      CONSTRAINT users_place_text     CHECK (char_length(city) <= 120 AND char_length(area) <= 120),
      CONSTRAINT users_position_whole CHECK ((lat IS NULL) = (lng IS NULL)),
      CONSTRAINT users_position_real  CHECK (lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180),
      -- A closed account keeps its place in the work history, but nothing that identifies the person.
      CONSTRAINT users_closed_empty   CHECK (
        closed_at IS NULL
        OR (NOT is_active AND email IS NULL AND phone IS NULL AND google_id IS NULL AND password_hash IS NULL)
      )
    );

    CREATE UNIQUE INDEX users_email_unique ON users (lower(email));
    CREATE UNIQUE INDEX users_google_unique ON users (google_id) WHERE google_id IS NOT NULL;

    CREATE TRIGGER users_updated_at BEFORE UPDATE ON users
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `);

exports.down = (knex) => knex.raw('DROP TABLE users');
