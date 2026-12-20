import crypto from 'crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env, isSmtpConfigured } from '../config/env';
import { db, getDatabaseEngine, stripPassword } from '../db/store';
import {
  adminSetupSchema,
  forgotPasswordSchema,
  getSafeErrorMessage,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  resetPasswordSchema,
} from '../utils/validation';
import {
  authRateLimiter,
  AuthPayload,
  clearRefreshCookie,
  parseCookies,
  REFRESH_COOKIE_NAME,
  requireAuth,
  setRefreshCookie,
  signAccessToken,
  signRefreshToken,
  verifyCookieOrigin,
} from '../middleware/auth';
import { buildOtpEmail, buildWelcomeEmail } from '../templates/emailTemplates';
import { sendEmailWithLog } from '../services/emailService';

const router = express.Router();

// GET /api/auth/status — exposes setup lock state without leaking secrets
router.get('/status', async (req, res) => {
  try {
    const adminCount = await db.countAdmins();
    const envAdminConfigured = Boolean(env.adminEmail && env.adminPassword);
    const cookies = parseCookies(req.headers.cookie);
    res.json({
      adminSetupAvailable: !envAdminConfigured && adminCount === 0,
      hasAdmin: adminCount > 0,
      hasSessionCookie: Boolean(cookies[REFRESH_COOKIE_NAME]),
      smtpConfigured: isSmtpConfigured(),
      databaseEngine: getDatabaseEngine(),
    });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// POST /api/auth/admin-setup — one-time atomic claim when no admin exists and env admin is unset
router.post('/admin-setup', authRateLimiter, async (req, res) => {
  try {
    const envAdminConfigured = Boolean(env.adminEmail && env.adminPassword);
    const adminCount = await db.countAdmins();
    if (envAdminConfigured || adminCount > 0) {
      res.status(403).json({ error: 'Administrator setup is already locked.' });
      return;
    }

    const data = adminSetupSchema.parse(req.body);
    const existing = await db.findUserByEmail(data.email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const admin = await db.createUser({
      fullName: data.fullName,
      email: data.email,
      mobile: data.mobile || '',
      password: passwordHash,
      role: 'admin',
      isEmailVerified: true,
      isActive: true,
      address: '',
      profileImage: '',
    });

    await db.getUserSettings(admin._id);
    const accessToken = signAccessToken(admin);
    const refreshToken = signRefreshToken(admin, true);
    setRefreshCookie(res, refreshToken, true);

    res.status(201).json({
      message: 'Administrator account created.',
      accessToken,
      user: stripPassword(admin),
    });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// POST /api/auth/register/request-otp
router.post('/register', authRateLimiter, async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await db.findUserByEmail(data.email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await db.createUser({
      fullName: data.fullName,
      email: data.email,
      mobile: data.mobile,
      password: passwordHash,
      role: 'customer',
      isEmailVerified: true, // No OTP, so auto-verified
      isActive: true,
      address: data.address || '',
      profileImage: data.profileImage || '',
    });

    await db.getUserSettings(user._id);

    // Welcome email is still a good idea
    if (isSmtpConfigured()) {
      const dashboardBase = env.appUrl || `http://localhost:${env.port}`;
      const welcome = buildWelcomeEmail({
        fullName: user.fullName,
        dashboardUrl: `${dashboardBase}/dashboard`,
      });
      const mailRes = await sendEmailWithLog({
        userId: user._id,
        recipientEmail: user.email,
        subject: welcome.subject,
        html: welcome.html,
        reminderStage: 'welcome',
      });
      await db.createNotification({
        userId: user._id,
        inventoryId: null,
        productName: 'FreshGuard Account',
        notificationType: 'welcome',
        message: 'Your account is ready! Start adding groceries to track expiry dates.',
        emailStatus: mailRes.deliveryStatus,
        isRead: false,
        sentAt: new Date().toISOString(),
      });
    }

    res.status(201).json({
      message: 'Registration successful! You can now log in.',
      user: stripPassword(user),
    });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// POST /api/auth/login
router.post('/login', authRateLimiter, async (req, res) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await db.findUserByEmail(data.email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: 'Your account has been deactivated. Contact support.' });
      return;
    }

    const ok = await bcrypt.compare(data.password, user.password);
    if (!ok) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user, data.rememberMe);
    setRefreshCookie(res, refreshToken, data.rememberMe);

    res.json({
      accessToken,
      user: stripPassword(user),
    });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// POST /api/auth/refresh — rotates access token from HttpOnly cookie
router.post('/refresh', verifyCookieOrigin, async (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const refreshToken = cookies[REFRESH_COOKIE_NAME];
  if (!refreshToken) {
    res.status(401).json({ error: 'No active session.' });
    return;
  }
  try {
    const payload = jwt.verify(refreshToken, env.jwtRefreshSecret) as AuthPayload;
    const user = await db.findUserById(payload.userId);
    if (!user || !user.isActive) {
      clearRefreshCookie(res);
      res.status(401).json({ error: 'Account unavailable.' });
      return;
    }
    const accessToken = signAccessToken(user);
    res.json({ accessToken, user: stripPassword(user) });
  } catch {
    clearRefreshCookie(res);
    res.status(401).json({ error: 'Session expired.' });
  }
});

// POST /api/auth/logout
router.post('/logout', verifyCookieOrigin, (_req, res) => {
  clearRefreshCookie(res);
  res.json({ message: 'Signed out successfully.' });
});

// POST /api/auth/forgot-password
router.post('/forgot-password', authRateLimiter, async (req, res) => {
  try {
    const data = forgotPasswordSchema.parse(req.body);
    if (!isSmtpConfigured()) {
      res.status(503).json({
        error:
          'Password reset email delivery is not configured on the server. Set SMTP_HOST, SMTP_USER, and SMTP_PASS to enable real email OTP.',
      });
      return;
    }

    const user = await db.findUserByEmail(data.email);
    if (!user) {
      // Avoid email enumeration
      res.json({
        message: 'If an account matches that email, a 6-digit reset verification code has been sent to your inbox.',
        smtpConfigured: true,
      });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(otp, 10);
    const savedOtp = await db.saveOtp({
      email: user.email,
      purpose: 'reset_password',
      otpHash,
      payloadJson: JSON.stringify({ userId: user._id }),
      expiresAt: Date.now() + 10 * 60 * 1000,
      attempts: 0,
    });

    const emailPayload = buildOtpEmail({
      fullName: user.fullName,
      otp,
      purpose: 'reset_password',
    });
    const mailRes = await sendEmailWithLog({
      userId: user._id,
      recipientEmail: user.email,
      subject: emailPayload.subject,
      html: emailPayload.html,
      reminderStage: 'password_reset_otp',
    });

    if (mailRes.deliveryStatus !== 'sent') {
      await db.deleteOtp(savedOtp._id);
      res.status(502).json({
        error: 'Could not send the password reset email. Please check SMTP settings and try again.',
      });
      return;
    }

    res.json({
      message: 'If an account matches that email, a 6-digit reset verification code has been sent to your inbox.',
      smtpConfigured: true,
    });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', authRateLimiter, async (req, res) => {
  try {
    const data = resetPasswordSchema.parse(req.body);
    const record = await db.findOtp(data.email, 'reset_password');
    if (!record || record.expiresAt < Date.now()) {
      if (record) await db.deleteOtp(record._id);
      res.status(400).json({ error: 'Verification code is missing or expired.' });
      return;
    }
    if (record.attempts >= 5) {
      await db.deleteOtp(record._id);
      res.status(429).json({ error: 'Too many invalid attempts. Request a new code.' });
      return;
    }
    const ok = await bcrypt.compare(data.otp, record.otpHash);
    if (!ok) {
      await db.updateOtpAttempts(record._id, record.attempts + 1);
      res.status(400).json({ error: 'Invalid verification code.' });
      return;
    }
    const user = await db.findUserByEmail(data.email);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const passwordHash = await bcrypt.hash(data.newPassword, 12);
    await db.updateUser(user._id, { password: passwordHash });
    await db.deleteOtp(record._id);
    res.json({ message: 'Password updated. You can now sign in.' });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  const settings = await db.getUserSettings(req.user!._id);
  res.json({ user: stripPassword(req.user!), settings });
});

// PUT /api/auth/profile
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const data = profileUpdateSchema.parse(req.body);
    const updated = await db.updateUser(req.user!._id, {
      fullName: data.fullName,
      mobile: data.mobile,
      address: data.address || '',
      profileImage: data.profileImage || '',
    });
    res.json({ user: updated ? stripPassword(updated) : null });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

export default router;