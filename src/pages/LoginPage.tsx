import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, Mail, X } from 'lucide-react';
import { FloatingProduce } from '../components/FloatingProduce';
import { Navbar } from '../components/Navbar';
import { AuthTransitionOverlay } from '../components/AuthTransitionOverlay';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { UserProfile } from '../types';

const LOGIN_REDIRECT_MS = 1800;

export function LoginPage() {
  const { setSession, authStatus } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const navState = (location.state as { email?: string; registered?: boolean } | null) || null;

  const [email, setEmail] = useState(navState?.email || '');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [grantedTarget, setGrantedTarget] = useState<{ path: string; label: string } | null>(null);

  // Forgot password modal state
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const smtpUnavailable = Boolean(authStatus && !authStatus.smtpConfigured);

  useEffect(() => {
    if (!grantedTarget) return;
    const timer = window.setTimeout(() => {
      navigate(grantedTarget.path, { replace: true });
    }, LOGIN_REDIRECT_MS);
    return () => window.clearTimeout(timer);
  }, [grantedTarget, navigate]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ accessToken: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, rememberMe }),
        skipAuthRefresh: true,
      });
      setSession(res.accessToken, res.user);
      const isAdmin = res.user.role === 'admin';
      showToast(`Access granted. Welcome back, ${res.user.fullName}!`, 'success');
      setGrantedTarget({
        path: isAdmin ? '/admin' : '/dashboard',
        label: isAdmin ? 'Admin Dashboard' : 'Customer Dashboard',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    setResetBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail }),
        skipAuthRefresh: true,
      });
      setResetStep('verify');
      showToast(res.message, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send reset code.', 'error');
    } finally {
      setResetBusy(false);
    }
  }

  async function handleConfirmReset(e: React.FormEvent) {
    e.preventDefault();
    setResetBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail, otp: resetOtp, newPassword: resetPassword }),
        skipAuthRefresh: true,
      });
      showToast(res.message, 'success');
      setResetOpen(false);
      setResetStep('request');
      setResetOtp('');
      setResetPassword('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reset failed.', 'error');
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#ECF7EA] via-[#FFFDF5] to-[#FFF2C9]/65 dark:from-[#0B1E15] dark:via-[#0B1A13] dark:to-[#183022]">
      <Navbar />

      <main className="relative flex-1 flex items-center justify-center px-5 py-14 overflow-hidden">
        <FloatingProduce variant="auth" />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-md glass-surface rounded-2xl border border-[#123524]/15 dark:border-white/15 p-7 sm:p-9 shadow-xl"
        >
          {grantedTarget ? (
            <AuthTransitionOverlay
              variant="access_granted"
              title="Access Granted"
              subtitle={`Credentials verified. Redirecting to your ${grantedTarget.label}...`}
              durationMs={LOGIN_REDIRECT_MS}
            />
          ) : (
            <>
              <div className="mb-7">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#123524] dark:text-[#FFFDF5]">
                  Sign In to FreshGuard
                </h1>
                <p className="mt-1.5 text-sm text-[#3D5C4B] dark:text-[#B5CEC0]">
                  {navState?.registered
                    ? 'Your account is verified. Sign in below to open your dashboard.'
                    : 'Access your food inventory, expiry calendar, and reminder history.'}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#FEECEB] dark:bg-[#3A1919] border border-[#DC2626]/30 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
                >
                  {error}
                </div>
              )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#5B7566] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                  placeholder="you@example.com"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#5B7566] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-11 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5B7566] hover:text-[#123524] dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-[#2F4F3E] dark:text-[#C8DDD0]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-[#123524]/25 accent-[#2E8B57]"
                />
                <span>Remember Me</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setResetEmail(email);
                  setResetOpen(true);
                }}
                className="font-semibold text-[#2E8B57] dark:text-[#98FB98] hover:underline"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Signing in...' : 'Login'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#123524]/10 dark:border-white/10 space-y-2.5 text-center text-sm">
            <p className="text-[#3D5C4B] dark:text-[#B5CEC0]">
              New to FreshGuard?{' '}
              <Link
                to="/register"
                className="font-semibold text-[#2E8B57] dark:text-[#98FB98] hover:underline"
              >
                Create New Account
              </Link>
            </p>
            {authStatus?.adminSetupAvailable && (
              <p className="text-xs text-[#4C6B59] dark:text-[#9CB7A7]">
                No administrator yet?{' '}
                <Link
                  to="/admin-setup"
                  className="font-semibold text-[#123524] dark:text-[#FFD166] underline underline-offset-2"
                >
                  First-run Admin Setup
                </Link>
              </p>
            )}
          </div>
            </>
          )}
        </motion.div>
      </main>

      {/* Forgot Password Modal */}
      {resetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1A13]/60 backdrop-blur-sm"
          onClick={() => setResetOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#FFFDF5] dark:bg-[#11261C] border border-[#123524]/15 dark:border-white/15 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 id="reset-dialog-title" className="font-display text-lg font-bold">
                Reset Your Password
              </h2>
              <button
                type="button"
                onClick={() => setResetOpen(false)}
                aria-label="Close password reset dialog"
                className="p-1 text-[#5B7566] hover:text-[#123524] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {resetStep === 'request' ? (
              <form onSubmit={handleRequestReset} className="space-y-4">
                <p className="text-xs text-[#3D5C4B] dark:text-[#B5CEC0]">
                  Enter your account email to receive a 6-digit password reset code in your inbox.
                </p>
                {smtpUnavailable && (
                  <div
                    role="status"
                    className="p-3 rounded-lg bg-[#FFF8E1] dark:bg-[#2A2310] border border-[#D97706]/30 text-xs text-[#7A4E0B] dark:text-[#FFD166] leading-relaxed"
                  >
                    Password reset email OTP requires <span className="font-mono">SMTP_HOST</span>,{' '}
                    <span className="font-mono">SMTP_USER</span>, and <span className="font-mono">SMTP_PASS</span> to be
                    configured on the server.
                  </div>
                )}
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                />
                <button
                  type="submit"
                  disabled={resetBusy || smtpUnavailable}
                  className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] disabled:opacity-60"
                >
                  {resetBusy ? 'Sending code...' : 'Send Reset Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmReset} className="space-y-4">
                <p className="text-xs text-[#3D5C4B] dark:text-[#B5CEC0]">
                  Check your email inbox (and spam folder) for the 6-digit reset code.
                </p>
                <div>
                  <label className="block text-xs font-semibold mb-1">6-digit Verification Code</label>
                  <input
                    required
                    maxLength={6}
                    inputMode="numeric"
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                    placeholder="000000"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                    placeholder="At least 8 characters"
                  />
                </div>
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22]"
                >
                  {resetBusy ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
