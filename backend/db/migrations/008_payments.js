exports.up = (knex) =>
  knex.raw(`
    CREATE TABLE payments (
      id                  uuid PRIMARY KEY DEFAULT uuidv7(),
      job_id              uuid NOT NULL REFERENCES jobs (id) ON DELETE RESTRICT,
      application_id      uuid NOT NULL REFERENCES applications (id) ON DELETE RESTRICT,
      hirer_id            uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
      worker_id           uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
      amount_paise        bigint NOT NULL,
      method              text NOT NULL DEFAULT 'cash',
      online_method       text,
      status              text NOT NULL DEFAULT 'logged_by_hirer',
      note                text NOT NULL DEFAULT '',
      worker_confirmed_at timestamptz,
      razorpay_order_id   text,
      razorpay_payment_id text,
      razorpay_signature  text,
      paid_at             timestamptz,
      created_at          timestamptz NOT NULL DEFAULT now(),
      updated_at          timestamptz NOT NULL DEFAULT now(),

      CONSTRAINT payments_application_unique UNIQUE (application_id),
      CONSTRAINT payments_amount             CHECK (amount_paise > 0),
      CONSTRAINT payments_method             CHECK (method IN ('cash', 'online')),
      CONSTRAINT payments_status             CHECK (status IN (
        'pending_online', 'logged_by_hirer', 'confirmed_by_worker', 'paid_online', 'disputed'
      )),
      CONSTRAINT payments_note_max           CHECK (char_length(note) <= 300)
    );

    CREATE INDEX payments_job ON payments (job_id);
    CREATE INDEX payments_hirer ON payments (hirer_id, created_at DESC);
    CREATE INDEX payments_worker ON payments (worker_id, created_at DESC);
    CREATE INDEX payments_razorpay_order ON payments (razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;

    CREATE TRIGGER payments_updated_at BEFORE UPDATE ON payments
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `);

exports.down = (knex) => knex.raw('DROP TABLE payments');
