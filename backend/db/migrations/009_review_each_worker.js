/** One review for each worker of a job. Before, a job with three workers allowed one review in all. */
exports.up = (knex) =>
  knex.raw(`
    DROP INDEX reviews_job_reviewer_unique;
    CREATE UNIQUE INDEX reviews_job_people_unique ON reviews (job_id, reviewer_id, reviewee_id) WHERE job_id IS NOT NULL;
  `);

// Fails when a job already has reviews for several workers. Nothing is changed then.
exports.down = (knex) =>
  knex.raw(`
    DROP INDEX reviews_job_people_unique;
    CREATE UNIQUE INDEX reviews_job_reviewer_unique ON reviews (job_id, reviewer_id) WHERE job_id IS NOT NULL;
  `);
