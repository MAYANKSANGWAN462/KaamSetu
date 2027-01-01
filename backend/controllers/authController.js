const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { setTokenCookie, clearTokenCookie } = require('../utils/generateToken');
const { hashPassword, passwordMatches } = require('../utils/password');
const { readPosition } = require('../utils/place');
const { canSendEmail, sendEmail, siteAddress } = require('../utils/emails');
const { LANGUAGES, isLanguage } = require('../constants/languages');
const { refuse, sendError } = require('../utils/answers');
const { tellProfileChanged } = require('../utils/notify');

/**
 * One-way hash used to store email-verification and password-reset tokens at
 * rest. The raw token is emailed to the user; only its SHA-256 digest is
 * persisted, so a database read alone cannot be used to take over an account.
 */
const hashToken = (raw) =>
  crypto.createHash('sha256').update(String(raw)).digest('hex');

/* ─── Helpers ────────────────────────────────────────────── */

function normalizeLocationInput(location) {
  if (location == null || location === '') return undefined;
  if (typeof location === 'object' && !Array.isArray(location)) {
    const { lat, lng } = location;
    const known = typeof lat === 'number' && typeof lng === 'number';
    return {
      ...(known ? readPosition(lat, lng) : readPosition()),
      city: String(location.city || '').trim().slice(0, 120),
      area: String(location.area || '').trim().slice(0, 120)
    };
  }
  const s = String(location).trim();
  if (!s) return undefined;
  return { ...readPosition(), city: s.slice(0, 120), area: '' };
}

/** The part of an account that its owner gets back after signing in or changing it. */
function buildSafeUser(user) {
  const { _id, name, email, phone, role, activeMode, language, location, profilePhoto, isVerified, createdAt } = user;
  return { _id, name, email, phone, role, activeMode, language, location, profilePhoto, isVerified, createdAt };
}

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{10,}$/;

/* ─── Controllers ────────────────────────────────────────── */

const registerUser = async (req, res) => {
  try {
    const { name, email, phone, password, location, language } = req.body;
    const isDev = process.env.NODE_ENV === 'development';
    const emailNormalized = String(email || '').toLowerCase().trim();

    if (!name || !emailNormalized || !password) {
      return refuse(res, 400, 'SIGNUP_MISSING');
    }

    if (isDev) {
      if (String(password).length < 6) {
        return refuse(res, 400, 'PASSWORD_TOO_SHORT', { min: 6 });
      }
    } else {
      if (!PASSWORD_REGEX.test(String(password))) {
        return refuse(res, 400, 'PASSWORD_TOO_WEAK');
      }
    }

    const phoneText = String(phone ?? '').trim();
    const phoneDigits = /^[0-9]{10}$/.test(phoneText) ? phoneText : '';

    if (await User.isEmailOrPhoneTaken(emailNormalized, phoneDigits)) {
      return refuse(res, 409, 'EMAIL_TAKEN');
    }

    const newUser = {
      name: String(name).trim(),
      email: emailNormalized,
      phone: phoneDigits,
      passwordHash: await hashPassword(password),
      location: normalizeLocationInput(location),
      // Unknown ones are left out: nobody is turned away over this
      language: isLanguage(language) ? language : undefined,
      isVerified: isDev
    };

    let rawVerificationToken = null;
    if (!isDev) {
      rawVerificationToken = crypto.randomBytes(32).toString('hex');
      newUser.verificationToken = hashToken(rawVerificationToken);
      newUser.verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
    }

    const user = await User.createUser(newUser);
    const userPayload = buildSafeUser(user);
    const token = setTokenCookie(res, user._id);

    if (!isDev && rawVerificationToken) {
      const link = `${siteAddress()}/verify-email?token=${encodeURIComponent(rawVerificationToken)}`;
      sendEmail('checkEmail', user, link).catch(
        (err) => console.error('[auth] Verification email failed:', err.message)
      );
    }

    return res.status(201).json({
      success: true,
      message: isDev
        ? 'Account created! You can now log in.'
        : 'Registration successful. Please verify your email before logging in.',
      token,
      data: userPayload
    });
  } catch (error) {
    return sendError(res, 'registerUser', error);
  }
};

const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const isDev = process.env.NODE_ENV === 'development';
    const emailNormalized = String(email || '').toLowerCase().trim();

    if (!emailNormalized || !password) {
      return refuse(res, 400, 'LOGIN_MISSING');
    }

    const login = await User.findLoginByEmail(emailNormalized);
    if (!login) {
      return refuse(res, 401, 'LOGIN_WRONG');
    }
    const { user, passwordHash } = login;

    if (user.isActive === false) {
      return refuse(res, 401, 'LOGIN_ACCOUNT_STOPPED');
    }

    if (!isDev && !user.isVerified) {
      return refuse(res, 403, 'EMAIL_NOT_CHECKED');
    }

    if (!(await passwordMatches(password, passwordHash))) {
      return refuse(res, 401, 'LOGIN_WRONG');
    }

    await User.updateUser(user._id, { lastLogin: new Date() });

    const userPayload = buildSafeUser(user);
    const token = setTokenCookie(res, user._id);

    return res.json({
      success: true,
      message: 'Login successful',
      token,
      data: userPayload
    });
  } catch (error) {
    return sendError(res, 'loginUser', error);
  }
};

const googleLogin = async (req, res) => {
  try {
    const { code, credential, redirect_uri } = req.body;

    if (!code && !credential) {
      return refuse(res, 400, 'GOOGLE_CODE_MISSING');
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return refuse(res, 500, 'GOOGLE_NOT_SET_UP');
    }

    let payload;

    if (code) {
      // Auth-code flow (popup opened from your own button — never blocked by browsers)
      const client = new OAuth2Client({
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        redirectUri: redirect_uri || 'postmessage',
      });
      let tokens;
      try {
        const tokenResponse = await client.getToken(code);
        tokens = tokenResponse.tokens;
      } catch (err) {
        console.error('[googleLogin] Code exchange failed:', err.message);
        return refuse(res, 401, 'GOOGLE_FAILED');
      }
      const verifyClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
      let ticket;
      try {
        ticket = await verifyClient.verifyIdToken({
          idToken: tokens.id_token,
          audience: process.env.GOOGLE_CLIENT_ID,
        });
      } catch (err) {
        console.error('[googleLogin] Token verification failed:', err.message);
        return refuse(res, 401, 'GOOGLE_TOKEN_NOT_VALID');
      }
      payload = ticket.getPayload();
    } else {
      // Legacy credential flow (kept for backward compatibility)
      const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
      let ticket;
      try {
        ticket = await client.verifyIdToken({
          idToken: credential,
          audience: process.env.GOOGLE_CLIENT_ID
        });
      } catch (err) {
        console.error('[googleLogin] Token verification failed:', err.message);
        return refuse(res, 401, 'GOOGLE_TOKEN_NOT_VALID');
      }
      payload = ticket.getPayload();
    }
    if (!payload?.email) {
      return refuse(res, 400, 'GOOGLE_ANSWER_NOT_VALID');
    }

    const { sub: googleId, name, email, picture } = payload;
    const emailNormalized = email.toLowerCase().trim();

    let user = await User.findUserForGoogle(googleId, emailNormalized);

    if (!user) {
      // No password: this account opens with Google, or after "Forgot password".
      user = await User.createUser({
        name: name || emailNormalized.split('@')[0],
        email: emailNormalized,
        googleId,
        profilePhoto: picture || '',
        isVerified: true
      });
    } else {
      user = await User.updateUser(user._id, {
        googleId: user.googleId || googleId,
        profilePhoto: user.profilePhoto || picture || '',
        isVerified: true,
        lastLogin: new Date()
      });
    }

    const userPayload = buildSafeUser(user);
    const token = setTokenCookie(res, user._id);

    return res.json({
      success: true,
      message: 'Google login successful',
      token,
      data: userPayload
    });
  } catch (error) {
    return sendError(res, 'googleLogin', error);
  }
};

const getUserProfile = async (req, res) => {
  try {
    return res.json({ success: true, data: buildSafeUser(req.user) });
  } catch (error) {
    return sendError(res, 'getUserProfile', error);
  }
};

const updateUserProfile = async (req, res) => {
  try {
    // NOTE: email and role are NOT updatable here
    // activeMode is updated via PATCH /api/auth/mode only
    const changes = {
      phone: req.body.phone,
      location: normalizeLocationInput(req.body.location)
    };
    if (req.body.name) changes.name = String(req.body.name).trim();
    const photo = req.body.profilePhoto || req.body.profileImage;
    if (photo) changes.profilePhoto = String(photo);

    const updatedUser = await User.updateUser(req.user._id, changes);
    if (!updatedUser) {
      return refuse(res, 404, 'USER_NOT_FOUND');
    }
    await tellProfileChanged(updatedUser._id);
    return res.json({
      success: true,
      message: 'Profile updated successfully',
      data: buildSafeUser(updatedUser)
    });
  } catch (error) {
    return sendError(res, 'updateUserProfile', error);
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const isDev = process.env.NODE_ENV === 'development';

    if (!currentPassword || !newPassword) {
      return refuse(res, 400, 'NEW_PASSWORD_MISSING');
    }

    if (isDev) {
      if (String(newPassword).length < 6) {
        return refuse(res, 400, 'NEW_PASSWORD_TOO_SHORT', { min: 6 });
      }
    } else {
      if (!PASSWORD_REGEX.test(String(newPassword))) {
        return refuse(res, 400, 'NEW_PASSWORD_TOO_WEAK');
      }
    }

    const login = await User.findLoginById(req.user._id);
    if (!login) {
      return refuse(res, 404, 'USER_NOT_FOUND');
    }

    if (!(await passwordMatches(currentPassword, login.passwordHash))) {
      return refuse(res, 401, 'CURRENT_PASSWORD_WRONG');
    }

    await User.updateUser(req.user._id, { passwordHash: await hashPassword(newPassword) });

    return res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    return sendError(res, 'changePassword', error);
  }
};

const logoutUser = async (req, res) => {
  try {
    clearTokenCookie(res);
    return res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    return sendError(res, 'logoutUser', error);
  }
};

const verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;
    if (!token || typeof token !== 'string') {
      return refuse(res, 400, 'EMAIL_LINK_MISSING');
    }

    if (!(await User.useVerificationLink(hashToken(token)))) {
      return refuse(res, 400, 'EMAIL_LINK_NOT_VALID');
    }

    return res.json({ success: true, message: 'Email verified successfully. You can now log in.' });
  } catch (error) {
    return sendError(res, 'verifyEmail', error);
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return refuse(res, 400, 'EMAIL_REQUIRED');
    }

    const emailNormalized = String(email).toLowerCase().trim();
    const user = await User.findUserByEmail(emailNormalized);

    // Always respond with success to prevent email enumeration
    const successMsg = 'If that email is registered, a password reset link has been sent.';
    if (!user) return res.json({ success: true, message: successMsg });

    if (!canSendEmail()) {
      // Return the same generic response as the "no such user" branch so a
      // misconfigured mailer can't be used to enumerate registered emails.
      console.error('[auth] Email not configured — reset email NOT sent for a registered user');
      return res.json({ success: true, message: successMsg });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    await User.updateUser(user._id, {
      resetPasswordToken: hashToken(rawToken),
      resetPasswordExpiry: new Date(Date.now() + 60 * 60 * 1000) // 1 hour
    });

    const link = `${siteAddress()}/reset-password?token=${encodeURIComponent(rawToken)}`;

    await sendEmail('resetPassword', user, link);

    return res.json({ success: true, message: successMsg });
  } catch (error) {
    return sendError(res, 'forgotPassword', error);
  }
};

const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    const isDev = process.env.NODE_ENV === 'development';

    if (!token || !password) {
      return refuse(res, 400, 'RESET_MISSING');
    }

    if (isDev) {
      if (String(password).length < 6) {
        return refuse(res, 400, 'PASSWORD_TOO_SHORT', { min: 6 });
      }
    } else {
      if (!PASSWORD_REGEX.test(String(password))) {
        return refuse(res, 400, 'PASSWORD_TOO_WEAK');
      }
    }

    // Checked first, because hashing is slow on purpose and unknown links should not cost that.
    const link = hashToken(token);
    const changed = (await User.hasResetLink(link)) && (await User.useResetLink(link, await hashPassword(password)));
    if (!changed) {
      return refuse(res, 400, 'RESET_LINK_NOT_VALID');
    }

    return res.json({ success: true, message: 'Password reset successful. You can now log in with your new password.' });
  } catch (error) {
    return sendError(res, 'resetPassword', error);
  }
};

const updateActiveMode = async (req, res) => {
  try {
    const { mode } = req.body;
    if (!['worker', 'hirer'].includes(mode)) {
      return refuse(res, 400, 'MODE_NOT_VALID');
    }

    const user = await User.updateUser(req.user._id, { activeMode: mode });
    if (!user) {
      return refuse(res, 404, 'USER_NOT_FOUND');
    }

    return res.json({ success: true, data: buildSafeUser(user) });
  } catch (error) {
    return sendError(res, 'updateActiveMode', error);
  }
};

/** The language this person reads. The website calls this after each choice. */
const updateLanguage = async (req, res) => {
  try {
    const { language } = req.body;
    if (!isLanguage(language)) {
      return refuse(res, 400, 'LANGUAGE_NOT_VALID', { valid: LANGUAGES.join(', ') });
    }
    const user = await User.updateUser(req.user._id, { language });
    if (!user) return refuse(res, 404, 'USER_NOT_FOUND');
    return res.json({ success: true, data: buildSafeUser(user) });
  } catch (error) {
    return sendError(res, 'updateLanguage', error);
  }
};

module.exports = {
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
};