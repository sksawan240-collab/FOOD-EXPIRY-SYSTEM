import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { FloatingProduce } from '../components/FloatingProduce';
import { Navbar } from '../components/Navbar';
import { AuthTransitionOverlay } from '../components/AuthTransitionOverlay';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { evaluatePasswordStrength } from '../utils/expiry';

const REGISTER_REDIRECT_MS = 2200;

export function RegisterPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState<'form' | 'success'>('form');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    confirmPassword: '',
    address: '',
    profileImage: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const strength = evaluatePasswordStrength(form.password);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(form),
        skipAuthRefresh: true,
      });
      showToast('Registration successful! Redirecting to login...', 'success');
      setStep('success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (step !== 'success') return;
    const timer = window.setTimeout(() => {
      navigate('/login', { replace: true, state: { email: form.email, registered: true } });
    }, REGISTER_REDIRECT_MS);
    return () => window.clearTimeout(timer);
  }, [step, navigate, form.email]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#ECF7EA] via-[#FFFDF5] to-[#FFE7B3]/55 dark:from-[#0B1E15] dark:via-[#0B1A13] dark:to-[#183022]">
      <Navbar />

      <main className="relative flex-1 flex items-center justify-center px-5 py-12 overflow-hidden">
        <FloatingProduce variant="auth" />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-xl glass-surface rounded-2xl border border-[#123524]/15 dark:border-white/15 p-7 sm:p-9 shadow-xl"
        >
          {step === 'success' ? (
            <AuthTransitionOverlay
              variant="registered"
              title="Registration Successful!"
              subtitle="Your email is verified and your account is ready. Redirecting to the login page..."
              durationMs={REGISTER_REDIRECT_MS}
            />
          ) : (
            <>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#123524] dark:text-[#FFFDF5]">
                Create Customer Account
              </h1>
              <p className="mt-1.5 text-sm text-[#3D5C4B] dark:text-[#B5CEC0]">
                Register to start managing your personal food inventory.
              </p>

              

              {error && (
                <div
                  role="alert"
                  className="mt-4 px-3.5 py-2.5 rounded-lg bg-[#FEECEB] dark:bg-[#3A1919] border border-[#DC2626]/30 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleRegister} className="mt-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="reg-name" className="block text-xs font-semibold mb-1.5">
                        Full Name
                      </label>
                      <input
                        id="reg-name"
                        required
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                        placeholder="Enter your full name"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-mobile" className="block text-xs font-semibold mb-1.5">
                        Mobile Number
                      </label>
                      <input
                        id="reg-mobile"
                        required
                        value={form.mobile}
                        onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                        placeholder="Enter mobile number"
                      />
                    </div>
                  </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold mb-1.5">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                  placeholder="you@example.com"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-password" className="block text-xs font-semibold mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="w-full px-3.5 pr-10 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                      placeholder="Min 8 characters"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5B7566]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="reg-confirm" className="block text-xs font-semibold mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                    placeholder="Repeat password"
                  />
                </div>
              </div>

              {form.password.length > 0 && (
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#4C6B59] dark:text-[#9CB7A7]">Password strength</span>
                    <span className="font-semibold">{strength.label}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#123524]/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${strength.colorClass}`}
                      style={{ width: `${(strength.score / 4) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="reg-address" className="block text-xs font-semibold mb-1.5">
                  Address (Optional)
                </label>
                <input
                  id="reg-address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                  placeholder="City, State"
                />
              </div>

              <div>
                <label htmlFor="reg-avatar-url" className="block text-xs font-semibold mb-1.5">
                  Profile Image URL (Optional)
                </label>
                <input
                  id="reg-avatar-url"
                  value={form.profileImage}
                  onChange={(e) => setForm({ ...form, profileImage: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                  placeholder="https://example.com/photo.jpg"
                />
                <p className="text-[11px] text-[#5B7566] dark:text-[#9CB7A7] mt-1">
                  You can also upload a photo file directly from My Profile after signing in.
                </p>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] disabled:opacity-60 transition-colors"
              >
                {busy ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>

          <p className="mt-6 pt-5 border-t border-[#123524]/10 dark:border-white/10 text-center text-sm text-[#3D5C4B] dark:text-[#B5CEC0]">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#2E8B57] dark:text-[#98FB98] hover:underline">
              Sign In
            </Link>
          </p>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
}