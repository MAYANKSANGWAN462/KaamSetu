exports.up = (knex) =>
  knex.raw(`
    CREATE TABLE jobs (
      id               uuid PRIMARY KEY DEFAULT uuidv7(),
      hirer_id         uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
      title            text NOT NULL,
      category         text NOT NULL DEFAULT '',
      description      text NOT NULL,
      wage_paise       bigint NOT NULL DEFAULT 0,
      wage_unit        text NOT NULL DEFAULT 'daily',
      workers_required integer NOT NULL DEFAULT 1,
      duration         text NOT NULL DEFAULT '',
      required_skills  text[] NOT NULL DEFAULT '{}',
      lat              double precision,
      lng              double precision,
      address          text NOT NULL DEFAULT '',
      geo              geography(Point, 4326) GENERATED ALWAYS AS
                         (ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography) STORED,
      status           text NOT NULL DEFAULT 'open',
      start_date       timestamptz,
      created_at       timestamptz NOT NULL DEFAULT now(),
      updated_at       timestamptz NOT NULL DEFAULT now(),

      CONSTRAINT jobs_title_required       CHECK (title <> ''),
      CONSTRAINT jobs_title_max            CHECK (char_length(title) <= 120),
      CONSTRAINT jobs_description_required CHECK (description <> ''),
      CONSTRAINT jobs_description_max      CHECK (char_length(description) <= 500),
      CONSTRAINT jobs_wage                 CHECK (wage_paise >= 0),
      CONSTRAINT jobs_wage_unit            CHECK (wage_unit IN ('hourly', 'daily', 'job')),
      CONSTRAINT jobs_workers_required     CHECK (workers_required >= 1),
      CONSTRAINT jobs_duration_max         CHECK (char_length(duration) <= 100),
      CONSTRAINT jobs_skills_max           CHECK (cardinality(required_skills) <= 30),
      CONSTRAINT jobs_address_max          CHECK (char_length(address) <= 200),
      CONSTRAINT jobs_position_whole       CHECK ((lat IS NULL) = (lng IS NULL)),
      CONSTRAINT jobs_position_real        CHECK (lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180),
      CONSTRAINT jobs_status               CHECK (status IN ('open', 'filled', 'in_progress', 'completed', 'cancelled'))
    );

    CREATE INDEX jobs_hirer ON jobs (hirer_id, status);
    CREATE INDEX jobs_newest ON jobs (status, created_at DESC);
    CREATE INDEX jobs_category ON jobs (category);
    CREATE INDEX jobs_geo ON jobs USING gist (geo);

    CREATE TRIGGER jobs_updated_at BEFORE UPDATE ON jobs
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `);

exports.down = (knex) => knex.raw('DROP TABLE jobs');
