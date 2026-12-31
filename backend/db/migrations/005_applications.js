exports.up = (knex) =>
  knex.raw(`
    CREATE TABLE applications (
      id         uuid PRIMARY KEY DEFAULT uuidv7(),
      -- Empty when a hirer contacted a worker directly.
      job_id     uuid REFERENCES jobs (id) ON DELETE RESTRICT,
      worker_id  uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
      hirer_id   uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
      status     text NOT NULL DEFAULT 'pending',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),

      CONSTRAINT applications_two_people CHECK (worker_id <> hirer_id),
      CONSTRAINT applications_status     CHECK (status IN ('pending', 'accepted', 'rejected', 'withdrawn', 'abandoned'))
    );

    CREATE UNIQUE INDEX applications_job_worker_unique ON applications (job_id, worker_id) WHERE job_id IS NOT NULL;
    CREATE INDEX applications_people ON applications (hirer_id, worker_id);
    CREATE INDEX applications_worker ON applications (worker_id, status);
    CREATE INDEX applications_hirer ON applications (hirer_id, status);

    CREATE TRIGGER applications_updated_at BEFORE UPDATE ON applications
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `);

exports.down = (knex) => knex.raw('DROP TABLE applications');
