// PostGIS understands distance on a map. set_updated_at keeps updated_at right in every table.
exports.up = (knex) =>
  knex.raw(`
    CREATE EXTENSION IF NOT EXISTS postgis;

    CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      NEW.updated_at := now();
      RETURN NEW;
    END
    $$;
  `);

// PostGIS stays: it may have been there before.
exports.down = (knex) => knex.raw('DROP FUNCTION set_updated_at()');
