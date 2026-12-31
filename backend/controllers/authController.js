const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { setTokenCookie, clearTokenCookie } = require('../utils/generateToken');
const { hashPassword, passwordMatches } = require('../utils/password');
const { readPosition } = require('../utils/place');
const { sendError } = require('../utils/answers');

/**
 * One-way hash used to store email-verification and password-reset tokens at
 * rest. The raw token is emailed to the user; only its SHA-256 digest is
 * persisted, so a database read alone cannot be used to take over an account.
 */
const hashToken = (raw) =>
  crypto.createHash('sha256').update(String(raw)).digest('hex');

/* ─── Email ─────────────────────────────────────────────── */

async function sendVerificationEmail(toEmail, token) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn('[auth] Email not configured — skipping verification email');
    return;
  }
  const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const link = `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;

  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587', 10),
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });

  await transporter.sendMail({
    from: `"KaamSetu" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: 'Verify your KaamSetu account',
    text: `Click to verify your email: ${link}`,
    html: `
      <h2>Welcome to KaamSetu!</h2>
      <p>Click the link below to verify your email address:</p>
      <a href="${link}" style="
        display:inline-block;padding:12px 24px;
        background:#7C3AED;color:#fff;
        border-radius:6px;text-decoration:none;
      ">Verify Email</a>
      <p>This link expires in 24 hours.</p>
      <p>If you did not create this account, ignore this email.</p>
    `
  });
}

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
  const { _id, name, email, phone, role, activeMode, location, profilePhoto, isVerified, createdAt } = user;
  return { _id, name, email, phone, role, activeMode, location, profilePhoto, isVerified, createdAt };
}

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{10,}$/;

/* ─── Controllers ────────────────────────────────────────── */

const registerUser = async (req, res) => {
  try {
    const { name, email, phone, password, location } = req.body;
    const isDev = process.env.NODE_ENV === 'development';
    const emailNormalized = String(email || '').toLowerCase().trim();

    if (!name || !emailNormalized || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required'
      });
    }

    if (isDev) {
      if (String(password).length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 6 characters'
        });
      }
    } else {
      if (!PASSWORD_REGEX.test(String(password))) {
        return res.status(400).json({
          success: false,
          message:
            'Password must be at least 10 characters and include uppercase, lowercase, number, and special character'
        });
      }
    }

    const phoneText = String(phone ?? '').trim();
    const phoneDigits = /^[0-9]{10}$/.test(phoneText) ? phoneText : '';

    if (await User.isEmailOrPhoneTaken(emailNormalized, phoneDigits)) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists'
      });
    }

    const newUser = {
      name: String(name).trim(),
      email: emailNormalized,
      phone: phoneDigits,
      passwordHash: await hashPassword(password),
      location: normalizeLocationInput(location),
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
      sendVerificationEmail(emailNormalized, rawVerificationToken).catch(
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
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    const login = await User.findLoginByEmail(emailNormalized);
    if (!login) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    const { user, passwordHash } = login;

    if (user.isActive === false) {
      return res.status(401).json({
        success: false,
        message: 'Account has been deactivated. Contact admin.'
      });
    }

    if (!isDev && !user.isVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email before logging in. Check your inbox.'
      });
    }

    if (!(await passwordMatches(password, passwordHash))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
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
      return res.status(400).json({
        success: false,
        message: 'Google authorization code is required'
      });
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).json({
        success: false,
        message: 'Google login is not configured on this server'
      });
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
        return res.status(401).json({ success: false, message: 'Invalid Google authorization code' });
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
        return res.status(401).json({ success: false, message: 'Invalid Google token' });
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
        return res.status(401).json({ success: false, message: 'Invalid Google token' });
      }
      payload = ticket.getPayload();
    }
    if (!payload?.email) {
      return res.status(400).json({ success: false, message: 'Invalid Google payload' });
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
      return res.status(404).json({ success: false, message: 'User not found' });
    }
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
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required'
      });
    }

    if (isDev) {
      if (String(newPassword).length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters'
        });
      }
    } else {
      if (!PASSWORD_REGEX.test(String(newPassword))) {
        return res.status(400).json({
          success: false,
          message:
            'New password must be at least 10 characters and include uppercase, lowercase, number, and special character'
        });
      }
    }

    const login = await User.findLoginById(req.user._id);
    if (!login) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (!(await passwordMatches(currentPassword, login.passwordHash))) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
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
      return res.status(400).json({
        success: false,
        message: 'Verification token is required'
      });
    }

    if (!(await User.useVerificationLink(hashToken(token)))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification link. Please register again.'
      });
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
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const emailNormalized = String(email).toLowerCase().trim();
    const user = await User.findUserByEmail(emailNormalized);

    // Always respond with success to prevent email enumeration
    const successMsg = 'If that email is registered, a password reset link has been sent.';
    if (!user) return res.json({ success: true, message: successMsg });

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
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

    const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',')[0].trim().replace(/\/$/, '');
    const link = `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT || '587', 10),
      secure: false,
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
    });

    await transporter.sendMail({
      from: `"KaamSetu" <${process.env.EMAIL_USER}>`,
      to: emailNormalized,
      subject: 'Reset your KaamSetu password',
      text: `Click to reset your password: ${link}\n\nThis link expires in 1 hour.`,
      html: `
        <h2>Password Reset Request</h2>
        <p>Click the link below to reset your KaamSetu password:</p>
        <a href="${link}" style="
          display:inline-block;padding:12px 24px;
          background:#7C3AED;color:#fff;
          border-radius:6px;text-decoration:none;font-weight:600;
        ">Reset Password</a>
        <p>This link expires in <strong>1 hour</strong>.</p>
        <p>If you did not request a password reset, ignore this email — your password will not change.</p>
      `
    });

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
      return res.status(400).json({ success: false, message: 'Token and new password are required' });
    }

    if (isDev) {
      if (String(password).length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
      }
    } else {
      if (!PASSWORD_REGEX.test(String(password))) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 10 characters and include uppercase, lowercase, number, and special character'
        });
      }
    }

    // Checked first, because hashing is slow on purpose and unknown links should not cost that.
    const link = hashToken(token);
    const changed = (await User.hasResetLink(link)) && (await User.useResetLink(link, await hashPassword(password)));
    if (!changed) {
      return res.status(400).json({ success: false, message: 'This reset link is invalid or has expired. Please request a new one.' });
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
      return res.status(400).json({ success: false, message: 'Invalid mode. Must be "worker" or "hirer"' });
    }

    const user = await User.updateUser(req.user._id, { activeMode: mode });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.json({ success: true, data: buildSafeUser(user) });
  } catch (error) {
    return sendError(res, 'updateActiveMode', error);
  }
};

module.exports = {
  registerUser,
  loginUser,
  googleLogin,
  getUserProfile,
  updateUserProfile,
  updateActiveMode,
  changePassword,
  logoutUser,
  verifyEmail,
  forgotPassword,
  resetPassword
};