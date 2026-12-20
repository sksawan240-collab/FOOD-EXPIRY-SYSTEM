import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { FloatingProduce } from '../components/FloatingProduce';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { UserProfile } from '../types';

export function AdminSetupPage() {
  const { authStatus, setSession, refreshAuthStatus } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    confirmPassword: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ accessToken: string; user: UserProfile }>(
        '/api/auth/admin-setup',
        {
          method: 'POST',
          body: JSON.stringify(form),
          skipAuthRefresh: true,
        }
      );
      setSession(res.accessToken, res.user);
      await refreshAuthStatus();
      showToast('Administrator account claimed and secured.', 'success');
      navigate('/admin');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Admin setup failed.';
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#ECF7EA] via-[#FFFDF5] to-[#FFF2C9]/65 dark:from-[#0B1E15] dark:via-[#0B1A13] dark:to-[#183022]">
      <Navbar />
      <main className="relative flex-1 flex items-center justify-center px-5 py-14 overflow-hidden">
        <FloatingProduce variant="auth" />

        <div className="relative z-10 w-full max-w-md glass-surface rounded-2xl border border-[#123524]/15 dark:border-white/15 p-8 shadow-xl">
          <div className="flex items-center gap-2.5 text-[#2E8B57] dark:text-[#98FB98] mb-3">
            <ShieldCheck className="h-6 w-6" />
            <span className="text-xs font-semibold">One-Time Setup</span>
          </div>

          <h1 className="font-display text-2xl font-bold text-[#123524] dark:text-[#FFFDF5]">
            Administrator Account Setup
          </h1>

          {authStatus && !authStatus.adminSetupAvailable ? (
            <div className="mt-4 space-y-4">
              <p className="text-sm text-[#3D5C4B] dark:text-[#B5CEC0] leading-relaxed">
                An administrator account is already configured, so first-run setup is locked.
              </p>
              <Link
                to="/login"
                className="inline-flex justify-center w-full py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22]"
              >
                Go to Login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <p className="text-xs text-[#3D5C4B] dark:text-[#B5CEC0] leading-relaxed">
                Claim the initial administrator account to manage the food catalog, categories, customer records, and scheduled reminders. This screen locks immediately once claimed.
              </p>

              {error && (
                <div className="px-3 py-2 rounded-lg bg-[#FEECEB] dark:bg-[#3A1919] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="admin-name" className="block text-xs font-semibold mb-1">Full Name</label>
                <input
                  id="admin-name"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                  placeholder="Admin Name"
                />
              </div>
              <div>
                <label htmlFor="admin-email" className="block text-xs font-semibold mb-1">Admin Email</label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                  placeholder="Enter administrator email"
                />
              </div>
              <div>
                <label htmlFor="admin-mobile" className="block text-xs font-semibold mb-1">Mobile Number</label>
                <input
                  id="admin-mobile"
                  required
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                  placeholder="Enter mobile number"
                />
              </div>
              <div>
                <label htmlFor="admin-pass" className="block text-xs font-semibold mb-1">Password</label>
                <input
                  id="admin-pass"
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                  placeholder="Min 8 characters"
                />
              </div>
              <div>
                <label htmlFor="admin-confirm" className="block text-xs font-semibold mb-1">Confirm Password</label>
                <input
                  id="admin-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white/80 dark:bg-[#0D2117]/80"
                  placeholder="Repeat password"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#123524] dark:bg-[#2E8B57] text-white hover:bg-[#2E8B57] disabled:opacity-60 transition-colors"
              >
                {busy ? 'Creating Admin...' : 'Claim Administrator Account'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
