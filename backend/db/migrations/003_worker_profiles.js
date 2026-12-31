exports.up = (knex) =>
  knex.raw(`
    CREATE TABLE worker_profiles (
      id                  uuid PRIMARY KEY DEFAULT uuidv7(),
      user_id             uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      category            text NOT NULL DEFAULT '',
      sub_category        text NOT NULL DEFAULT '',
      skills              text[] NOT NULL DEFAULT '{}',
      bio                 text NOT NULL DEFAULT '',
      years_of_experience smallint NOT NULL DEFAULT 0,
      available_days      text[] NOT NULL DEFAULT '{}',
      availability_note   text NOT NULL DEFAULT '',
      wage_paise          bigint NOT NULL DEFAULT 0,
      wage_unit           text NOT NULL DEFAULT 'daily',
      is_available        boolean NOT NULL DEFAULT true,
      lat                 double precision,
      lng                 double precision,
      address             text NOT NULL DEFAULT '',
      geo                 geography(Point, 4326) GENERATED ALWAYS AS
                            (ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography) STORED,
      portfolio           text[] NOT NULL DEFAULT '{}',
      rating_avg          numeric(2, 1) NOT NULL DEFAULT 0,
      rating_count        integer NOT NULL DEFAULT 0,
      created_at          timestamptz NOT NULL DEFAULT now(),
      updated_at          timestamptz NOT NULL DEFAULT now(),

      CONSTRAINT worker_profiles_user_unique    UNIQUE (user_id),
      CONSTRAINT worker_profiles_skills_max     CHECK (cardinality(skills) <= 30),
      CONSTRAINT worker_profiles_bio_max        CHECK (char_length(bio) <= 500),
      CONSTRAINT worker_profiles_years          CHECK (years_of_experience BETWEEN 0 AND 50),
      CONSTRAINT worker_profiles_days           CHECK (available_days <@ ARRAY[
        'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
      ]),
      CONSTRAINT worker_profiles_note_max       CHECK (char_length(availability_note) <= 200),
      CONSTRAINT worker_profiles_wage           CHECK (wage_paise >= 0),
      CONSTRAINT worker_profiles_wage_unit      CHECK (wage_unit IN ('hourly', 'daily', 'job')),
      CONSTRAINT worker_profiles_address_max    CHECK (char_length(address) <= 200),
      CONSTRAINT worker_profiles_position_whole CHECK ((lat IS NULL) = (lng IS NULL)),
      CONSTRAINT worker_profiles_position_real  CHECK (lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180),
      CONSTRAINT worker_profiles_portfolio_max  CHECK (cardinality(portfolio) <= 5),
      CONSTRAINT worker_profiles_rating         CHECK (rating_avg BETWEEN 0 AND 5 AND rating_count >= 0)
    );

    CREATE INDEX worker_profiles_category ON worker_profiles (category, is_available);
    CREATE INDEX worker_profiles_geo ON worker_profiles USING gist (geo);

    CREATE TRIGGER worker_profiles_updated_at BEFORE UPDATE ON worker_profiles
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `);

exports.down = (knex) => knex.raw('DROP TABLE worker_profiles');
