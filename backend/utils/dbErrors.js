/**
 * Turns a database error into the message a person should see. The text of the database
 * itself can contain an email or phone number, so it is never sent and never logged.
 */
const DUPLICATE = {
  users_email_unique: 'An account with this email already exists',
  users_google_unique: 'This Google account is already in use',
  worker_profiles_user_unique: 'You already have a worker profile',
  applications_job_worker_unique: 'You have already applied for this job',
  reviews_job_people_unique: 'You have already rated this worker for this job',
  payments_application_unique: 'Payment already logged for this application'
};

const NOT_ALLOWED = {
  users_name_min: 'Name must be at least 2 characters',
  users_name_max: 'Name cannot exceed 80 characters',
  users_email_format: 'Please enter a valid email',
  users_email_required: 'Email is required',
  users_phone_format: 'Phone must be exactly 10 digits',
  worker_profiles_bio_max: 'Bio cannot exceed 500 characters',
  worker_profiles_portfolio_max: 'Portfolio limit reached. Maximum 5 images allowed. Delete some to add more.',
  jobs_title_required: 'Job title is required',
  jobs_title_max: 'Title cannot exceed 120 characters',
  jobs_description_required: 'Description is required',
  jobs_description_max: 'Description cannot exceed 500 characters',
  jobs_workers_required: 'workersRequired must be at least 1',
  messages_content_required: 'Message content is required',
  messages_content_max: 'Message cannot exceed 5000 characters',
  reviews_rating: 'Rating must be an integer between 1 and 5',
  reviews_comment_max: 'Comment cannot exceed 2000 characters',
  payments_amount: 'amount must be a positive number',
  payments_note_max: 'Note cannot exceed 300 characters'
};

const isDbError = (error) => Boolean(error && error.severity && /^[0-9A-Z]{5}$/.test(error.code || ''));

/** { status, message } for errors we understand, otherwise null. */
function explainDbError(error) {
  if (!isDbError(error)) return null;
  switch (error.code) {
    case '23505': // the same thing twice
      return { status: 409, message: DUPLICATE[error.constraint] || 'This already exists' };
    case '23001': // something else still points to it
      return { status: 409, message: 'This is still in use, so it cannot be deleted' };
    case '23503': // points to something that was deleted a moment ago
      return { status: 409, message: 'This was just removed. Please go back and try again.' };
    case '23514': // breaks a rule of the table
      return { status: 400, message: NOT_ALLOWED[error.constraint] || 'This value is not allowed' };
    case '23502': // something required is empty
      return { status: 400, message: 'Something required is missing' };
    case '22P02': // not an ID or not a number
      return { status: 404, message: 'Not found' };
    case '22003':
      return { status: 400, message: 'This number is too large' };
    case '22021': // a character PostgreSQL cannot store
      return { status: 400, message: 'This text contains a character that cannot be saved' };
    case '40001': // two people changed the same thing at the same moment
    case '40P01':
      return { status: 503, message: 'Please try again' };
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
