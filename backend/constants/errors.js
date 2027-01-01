/**
 * Every reason the server can give for saying no. Each has a code that never changes, and an
 * English sentence for logs and for clients that do not know the code.
 *
 * The website shows its own sentence for the code, in the language of the reader:
 * frontend/src/locales/<language>/errors.json. `npm run check:locales` in frontend fails when
 * a code from FOR_PEOPLE has no sentence there.
 *
 * {{name}} is filled in from `values`.
 */

/** What a person can run into while using the website. */
const FOR_PEOPLE = {
  // Anything
  SERVER_ERROR: 'Internal server error',
  NOT_FOUND: 'Not found',
  ALREADY_EXISTS: 'This already exists',
  STILL_IN_USE: 'This is still in use, so it cannot be deleted',
  JUST_REMOVED: 'This was just removed. Please go back and try again.',
  VALUE_NOT_ALLOWED: 'This value is not allowed',
  SOMETHING_MISSING: 'Something required is missing',
  NUMBER_TOO_LARGE: 'This number is too large',
  TEXT_CANNOT_BE_SAVED: 'This text contains a character that cannot be saved',
  PLEASE_TRY_AGAIN: 'Please try again',
  TOO_MANY_REQUESTS: 'Too many requests. Please slow down.',
  NOT_ALLOWED: 'Not authorized',

  // Signing in and signing up
  NOT_SIGNED_IN: 'Not authorized, no token provided',
  LOGIN_PERSON_GONE: 'Not authorized, user not found',
  LOGIN_NOT_VALID: 'Invalid token',
  LOGIN_EXPIRED: 'Token expired',
  ACCOUNT_STOPPED: 'Account deactivated. Please contact admin.',
  LOGIN_ACCOUNT_STOPPED: 'Account has been deactivated. Contact admin.',
  LOGIN_WRONG: 'Invalid email or password',
  LOGIN_MISSING: 'Email and password are required',
  EMAIL_NOT_CHECKED: 'Please verify your email before logging in. Check your inbox.',
  SIGNUP_MISSING: 'Name, email, and password are required',
  NAME_REQUIRED: 'Name is required',
  NAME_TOO_SHORT: 'Name must be at least 2 characters',
  NAME_TOO_LONG: 'Name cannot exceed 80 characters',
  EMAIL_REQUIRED: 'Email is required',
  EMAIL_NOT_VALID: 'Please enter a valid email',
  EMAIL_TAKEN: 'An account with this email already exists',
  PHONE_NOT_VALID: 'Phone must be exactly 10 digits',
  PASSWORD_REQUIRED: 'Password is required',
  PASSWORD_TOO_SHORT: 'Password must be at least {{min}} characters',
  PASSWORD_TOO_WEAK: 'Password must be at least 10 characters and include uppercase, lowercase, number, and special character',
  NEW_PASSWORD_MISSING: 'Current password and new password are required',
  NEW_PASSWORD_TOO_SHORT: 'New password must be at least {{min}} characters',
  NEW_PASSWORD_TOO_WEAK: 'New password must be at least 10 characters and include uppercase, lowercase, number, and special character',
  CURRENT_PASSWORD_WRONG: 'Current password is incorrect',
  RESET_LINK_NOT_VALID: 'This reset link is invalid or has expired. Please request a new one.',
  RESET_MISSING: 'Token and new password are required',
  EMAIL_LINK_NOT_VALID: 'Invalid or expired verification link. Please register again.',
  GOOGLE_TAKEN: 'This Google account is already in use',
  GOOGLE_FAILED: 'Invalid Google authorization code',
  GOOGLE_TOKEN_NOT_VALID: 'Invalid Google token',
  GOOGLE_NOT_SET_UP: 'Google login is not configured on this server',
  TOO_MANY_LOGINS: 'Too many login attempts. Try again in 15 minutes.',
  TOO_MANY_SIGNUPS: 'Too many registration attempts. Try again later.',
  TOO_MANY_ATTEMPTS: 'Too many attempts. Try again later.',
  USER_NOT_FOUND: 'User not found',

  // Jobs
  JOB_NOT_FOUND: 'Job not found',
  JOB_NOT_OPEN_FOR_CHANGES: 'Only open jobs can be updated',
  JOB_HAS_WORKERS: 'Cannot delete a job that has accepted workers. Close the job instead.',
  JOB_HAS_PAYMENT_CAN_CLOSE: 'This job has a payment, so it cannot be deleted. You can close it instead.',
  JOB_HAS_PAYMENT: 'This job has a payment, so it cannot be deleted. It stays in your list as a record.',
  JOB_HAS_REVIEW_CAN_CLOSE: 'This job has a review, so it cannot be deleted. You can close it instead.',
  JOB_HAS_REVIEW: 'This job has a review, so it cannot be deleted. It stays in your list as a record.',
  JOB_WRONG_STEP: "Cannot move job from '{{from}}' to '{{to}}'",
  JOB_NEEDS_A_WORKER: 'Accept at least one worker before the work starts',
  JOB_TITLE_REQUIRED: 'Job title is required',
  JOB_TITLE_TOO_LONG: 'Title cannot exceed 120 characters',
  JOB_DESCRIPTION_REQUIRED: 'Description is required',
  JOB_DESCRIPTION_TOO_LONG: 'Description cannot exceed 500 characters',

  // Asking for work
  APPLICATION_NOT_FOUND: 'Application not found',
  ALREADY_APPLIED: 'You have already applied for this job',
  JOB_CLOSED_FOR_APPLYING: 'This job is no longer accepting applications',
  OWN_JOB: 'You cannot apply to your own job posting',
  WORKER_TOOK_IT_BACK: 'This worker took the application back',
  JOB_IS_OVER: 'This job is over, so nobody can be accepted any more',
  JOB_IS_FULL: 'This job only needs {{count}} worker(s) and that quota is already filled',
  ONLY_ACCEPTED_CAN_LEAVE: 'Can only mark accepted workers as abandoned',
  CANNOT_WITHDRAW: "Cannot withdraw an application with status '{{status}}'",
  WORK_IS_FINISHED: 'This work is finished, so you cannot leave it any more',

  // Workers
  WORKER_NOT_FOUND: 'Worker not found',
  NO_WORK_DETAILS: 'No worker profile found. Please set up your profile.',
  WORK_DETAILS_FIRST: 'Worker profile not found. Create your profile first.',
  WORK_DETAILS_EXIST: 'You already have a worker profile',
  WORK_KIND_REQUIRED: 'Category is required to create a worker profile',
  BIO_TOO_LONG: 'Bio cannot exceed 500 characters',
  OWN_CONTACT: 'You cannot contact yourself',
  PHOTOS_FULL: 'Portfolio limit reached. Maximum 5 images allowed. Delete some to add more.',
  PHOTO_MISSING: 'No files uploaded',
  PHOTO_KIND: 'Only image files are allowed (jpeg, jpg, png, webp)',
  PHOTO_TOO_LARGE: 'File too large',

  // Messages
  MESSAGE_EMPTY: 'Message content is required',
  MESSAGE_TOO_LONG: 'Message cannot exceed 5000 characters',
  OWN_MESSAGE: 'You cannot message yourself',
  RECEIVER_NOT_FOUND: 'Receiver not found',
  NOT_CONNECTED: 'You can only message users you have a job interaction with',
  CHAT_NOT_YOURS: 'You do not have access to this conversation',
  MESSAGE_NOT_FOUND: 'Message not found',

  // Reviews
  REVIEW_NOT_FOUND: 'Review not found',
  ALREADY_RATED: 'You have already rated this worker for this job',
  RATING_NOT_VALID: 'Rating must be an integer between 1 and 5',
  RATE_LATER: 'Reviews are only allowed after the job is filled',
  RATE_NOT_ACCEPTED: 'This worker was not accepted for the specified job',
  RATE_NOT_CONNECTED: 'You can only review workers you have interacted with',
  REVIEW_TOO_LONG: 'Comment cannot exceed 2000 characters',

  // Payments
  PAYMENT_NOT_FOUND: 'Payment not found',
  PAYMENT_RECORD_NOT_FOUND: 'Payment record not found',
  ALREADY_PAID: 'Payment already logged for this application',
  AMOUNT_NOT_A_NUMBER: 'amount must be a non-negative number',
  AMOUNT_NOT_POSITIVE: 'amount must be a positive number',
  AMOUNT_TOO_LARGE: 'This amount is too large',
  PAY_ONLY_ACCEPTED: 'Payment can only be logged for accepted applications',
  PAY_JOB_GONE: 'Associated job not found',
  PAY_AFTER_WORK: 'Payment can only be logged after the job is marked complete',
  PAY_NOTE_TOO_LONG: 'Note cannot exceed 300 characters',
  PAYMENT_NOT_VERIFIED: 'Payment verification failed — invalid signature',
  CONFIRM_ONLY_CASH: 'Only cash payments need manual worker confirmation',
  ALREADY_CONFIRMED: 'Payment is already confirmed or disputed'
};

/** Mistakes of a program, and the admin screens. The website shows its general sentence. */
const TECHNICAL = {
  BAD_REQUEST: 'Bad request',
  INVALID_VALUE: 'Invalid value',
  NEWS_NOT_FOUND: 'Notification not found',
  BEFORE_NOT_VALID: 'before must be the "next" of the page before',
  LAST_MESSAGE_MISSING: 'lastMessageId is required',
  CLIENT_ID_NOT_VALID: 'clientId must be a UUID in small letters',
  ROUTE_NOT_FOUND: 'Route {{path}} not found',
  ROLE_NOT_ALLOWED: "User role '{{role}}' is not authorized to access this route",
  SIDE_MISSING: 'Add ?as=worker or ?as=hirer',
  MODE_NOT_VALID: 'Invalid mode. Must be "worker" or "hirer"',
  LANGUAGE_NOT_VALID: 'Unknown language. Valid values: {{valid}}',
  CATEGORY_NOT_VALID: 'Invalid category. Valid values: {{valid}}',
  STATUS_NOT_VALID: 'Invalid status. Valid values: {{valid}}',
  STATUS_NOT_ONE_OF: 'Status must be one of: {{valid}}',
  APPLICATION_STATUS_NOT_VALID: 'Status must be "accepted", "rejected", or "abandoned"',
  EMAIL_LINK_MISSING: 'Verification token is required',
  GOOGLE_CODE_MISSING: 'Google authorization code is required',
  GOOGLE_LOGIN_MISSING: 'Provide Google credential (ID token) or authorization code',
  GOOGLE_ANSWER_NOT_VALID: 'Invalid Google payload',

  JOB_FIELDS_MISSING: 'title, description, and category are required',
  JOB_PLACE_MISSING: 'location must include address or lat/lng coordinates',
  JOB_WORKERS_NOT_VALID: 'workersRequired must be at least 1',
  JOB_UPDATE_NOT_ALLOWED: 'Not authorized to update this job',
  JOB_DELETE_NOT_ALLOWED: 'Not authorized to delete this job',
  APPLICANTS_NOT_ALLOWED: 'Not authorized to view applicants for this job',
  APPLICATION_UPDATE_NOT_ALLOWED: 'Not authorized to update this application',
  APPLICATION_WITHDRAW_NOT_ALLOWED: 'Not authorized to withdraw this application',
  JOB_ID_MISSING: 'jobId is required',
  WORKER_ID_MISSING: 'workerId is required',
  WORKER_ID_NOT_VALID: 'Invalid worker id',
  JOB_OR_WORKER_ID_MISSING: 'Provide jobId or workerId as query parameter',
  AVAILABILITY_NOT_VALID: 'isAvailable must be a boolean (true or false)',
  PHOTO_ADDRESS_MISSING: 'Image URL is required in request body or query string',
  PHOTO_NOT_IN_PORTFOLIO: 'Image URL not found in portfolio',
  PHOTO_WITHOUT_PROFILE: 'Worker profile not found',
  MESSAGE_FIELDS_MISSING: 'receiverId and content are required',
  CHAT_ID_NOT_VALID: 'Invalid conversationId format',
  REVIEW_FIELDS_MISSING: 'workerId and rating are required',
  REVIEW_CREATE_NOT_ALLOWED: 'Not authorized to review this job',
  REVIEW_UPDATE_NOT_ALLOWED: 'Not authorized to update this review',
  REVIEW_DELETE_NOT_ALLOWED: 'Not authorized to delete this review',
  PAYMENT_FIELDS_MISSING: 'applicationId and amount are required',
  PAYMENT_ANSWER_MISSING: 'razorpay_order_id, razorpay_payment_id, razorpay_signature, and applicationId are required',
  WEBHOOK_NOT_SIGNED: 'Webhook secret or signature missing',
  WEBHOOK_NOT_VALID: 'Invalid webhook signature',

  ADMIN_LOGIN_WRONG: 'Invalid admin credentials',
  ADMIN_STOPPED: 'Admin account is deactivated',
  ADMIN_ACTIVE_MISSING: 'isActive (boolean) is required',
  ADMIN_CANNOT_STOP_SELF: 'You cannot suspend your own admin account',
  ADMIN_CANNOT_DELETE_SELF: 'You cannot delete your own admin account'
};

const ERRORS = { ...FOR_PEOPLE, ...TECHNICAL };

/** The English sentence of a code. */
function errorMessage(code, values = {}) {
  const sentence = ERRORS[code];
  if (!sentence) throw new Error(`Unknown error code "${code}". Add it to constants/errors.js.`);
  return sentence.replace(/\{\{(\w+)\}\}/g, (_, name) => String(values[name]));
}

module.exports = { FOR_PEOPLE, TECHNICAL, ERRORS, errorMessage };
