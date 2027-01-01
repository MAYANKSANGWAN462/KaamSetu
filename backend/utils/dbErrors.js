/**
 * Turns a database error into a code from constants/errors.js. The text of the database
 * itself can contain an email or phone number, so it is never sent and never logged.
 */
const DUPLICATE = {
  users_email_unique: 'EMAIL_TAKEN',
  users_google_unique: 'GOOGLE_TAKEN',
  worker_profiles_user_unique: 'WORK_DETAILS_EXIST',
  applications_job_worker_unique: 'ALREADY_APPLIED',
  reviews_job_people_unique: 'ALREADY_RATED',
  payments_application_unique: 'ALREADY_PAID'
};

const NOT_ALLOWED = {
  users_name_min: 'NAME_TOO_SHORT',
  users_name_max: 'NAME_TOO_LONG',
  users_email_format: 'EMAIL_NOT_VALID',
  users_email_required: 'EMAIL_REQUIRED',
  users_phone_format: 'PHONE_NOT_VALID',
  worker_profiles_bio_max: 'BIO_TOO_LONG',
  worker_profiles_portfolio_max: 'PHOTOS_FULL',
  jobs_title_required: 'JOB_TITLE_REQUIRED',
  jobs_title_max: 'JOB_TITLE_TOO_LONG',
  jobs_description_required: 'JOB_DESCRIPTION_REQUIRED',
  jobs_description_max: 'JOB_DESCRIPTION_TOO_LONG',
  jobs_workers_required: 'JOB_WORKERS_NOT_VALID',
  messages_content_required: 'MESSAGE_EMPTY',
  messages_content_max: 'MESSAGE_TOO_LONG',
  reviews_rating: 'RATING_NOT_VALID',
  reviews_comment_max: 'REVIEW_TOO_LONG',
  payments_amount: 'AMOUNT_NOT_POSITIVE',
  payments_note_max: 'PAY_NOTE_TOO_LONG'
};

const isDbError = (error) => Boolean(error && error.severity && /^[0-9A-Z]{5}$/.test(error.code || ''));

/** { status, code } for errors we understand, otherwise null. */
function explainDbError(error) {
  if (!isDbError(error)) return null;
  switch (error.code) {
    case '23505': // the same thing twice
      return { status: 409, code: DUPLICATE[error.constraint] || 'ALREADY_EXISTS' };
    case '23001': // something else still points to it
      return { status: 409, code: 'STILL_IN_USE' };
    case '23503': // points to something that was deleted a moment ago
      return { status: 409, code: 'JUST_REMOVED' };
    case '23514': // breaks a rule of the table
      return { status: 400, code: NOT_ALLOWED[error.constraint] || 'VALUE_NOT_ALLOWED' };
    case '23502': // something required is empty
      return { status: 400, code: 'SOMETHING_MISSING' };
    case '22P02': // not an ID or not a number
      return { status: 404, code: 'NOT_FOUND' };
    case '22003':
      return { status: 400, code: 'NUMBER_TOO_LARGE' };
    case '22021': // a character PostgreSQL cannot store
      return { status: 400, code: 'TEXT_CANNOT_BE_SAVED' };
    case '40001': // two people changed the same thing at the same moment
    case '40P01':
      return { status: 503, code: 'PLEASE_TRY_AGAIN' };
    default:
      return null;
  }
}

/** What may go into the log. Class 42 is a mistake in our own SQL and holds no personal values. */
function describeForLog(error) {
  // "Connection refused" has only a code, and no message.
  if (!isDbError(error)) return error.message || error.code || error.name;
  const rule = error.constraint ? ` (${error.constraint})` : '';
  return `database error ${error.code}${rule}${error.code.startsWith('42') ? `: ${error.message}` : ''}`;
}

module.exports = { explainDbError, describeForLog, isDbError };
