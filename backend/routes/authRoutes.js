const express = require('express');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const router = express.Router();
const {
  registerUser,
  loginUser,
  googleLogin,
  getUserProfile,
  updateUserProfile,
  updateActiveMode,
  updateLanguage,
  changePassword,
  logoutUser,
  verifyEmail,
  forgotPassword,
  resetPassword
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');
const { refusalBody, refuse } = require('../utils/answers');

const isDev = process.env.NODE_ENV === 'development';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 100 : 5,
  message: refusalBody('TOO_MANY_LOGINS'),
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isDev ? 50 : 3,
  message: refusalBody('TOO_MANY_SIGNUPS'),
  standardHeaders: true,
  legacyHeaders: false
});

const googleLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 100 : 20,
  message: refusalBody('TOO_MANY_ATTEMPTS'),
  standardHeaders: true,
  legacyHeaders: false
});

const minPasswordLength = isDev ? 6 : 10;

// What a check says is a code from constants/errors.js, or { code, values }
const registerValidation = [
  body('name')
    .notEmpty().withMessage('NAME_REQUIRED')
    .isLength({ min: 2 }).withMessage('NAME_TOO_SHORT'),
  body('email')
    .isEmail().withMessage('EMAIL_NOT_VALID'),
  body('phone')
    .optional()
    .matches(/^[0-9]{10}$/).withMessage('PHONE_NOT_VALID'),
  body('password')
    .isLength({ min: minPasswordLength })
    .withMessage({ code: 'PASSWORD_TOO_SHORT', values: { min: minPasswordLength } }),
  body('location').optional()
];

const loginValidation = [
  body('email').isEmail().withMessage('EMAIL_NOT_VALID'),
  body('password').notEmpty().withMessage('PASSWORD_REQUIRED')
];

const googleValidation = [
  body('credential').optional().isString(),
  body('email').optional().isEmail(),
  body('name').optional(),
  body('googleId').optional()
];

function googleBodyGuard(req, res, next) {
  if (req.body.credential) return next();
  if (req.body.code) return next();
  if (req.body.email && req.body.googleId) return next();
  return refuse(res, 400, 'GOOGLE_LOGIN_MISSING');
}

// Public routes
router.post('/register', registerLimiter, registerValidation, validate, registerUser);
router.post('/login',    loginLimiter,    loginValidation,    validate, loginUser);
router.post('/google',   googleLimiter,   googleValidation,   validate, googleBodyGuard, googleLogin);
router.get('/verify-email', verifyEmail);
router.post('/logout', logoutUser);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

// Protected routes
router.get('/me', protect, getUserProfile);
router.put('/profile', protect, updateUserProfile);
router.patch('/mode', protect, updateActiveMode);
router.patch('/language', protect, updateLanguage);
router.put('/change-password', protect, changePassword);

module.exports = router;