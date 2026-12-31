exports.up = (knex) =>
  knex.raw(`
    CREATE TABLE reviews (
      id          uuid PRIMARY KEY DEFAULT uuidv7(),
      reviewer_id uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
      reviewee_id uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
      -- Empty for a review after direct contact.
      job_id      uuid REFERENCES jobs (id) ON DELETE RESTRICT,
      rating      smallint NOT NULL,
      comment     text NOT NULL DEFAULT '',
      created_at  timestamptz NOT NULL DEFAULT now(),
      updated_at  timestamptz NOT NULL DEFAULT now(),

      CONSTRAINT reviews_two_people  CHECK (reviewer_id <> reviewee_id),
      CONSTRAINT reviews_rating      CHECK (rating BETWEEN 1 AND 5),
      CONSTRAINT reviews_comment_max CHECK (char_length(comment) <= 2000)
    );

    CREATE UNIQUE INDEX reviews_job_reviewer_unique ON reviews (job_id, reviewer_id) WHERE job_id IS NOT NULL;
    CREATE INDEX reviews_reviewee ON reviews (reviewee_id, created_at DESC);
    CREATE INDEX reviews_reviewer ON reviews (reviewer_id);

    CREATE TRIGGER reviews_updated_at BEFORE UPDATE ON reviews
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `);

exports.down = (knex) => knex.raw('DROP TABLE reviews');
