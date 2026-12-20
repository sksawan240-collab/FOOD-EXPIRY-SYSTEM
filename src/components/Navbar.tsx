import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHome = location.pathname === '/';
  const sectionHref = (hash: string) => (isHome ? hash : `/${hash}`);
  const dashboardPath = user?.role === 'admin' ? '/admin' : '/dashboard';

  return (
    <header className="sticky top-0 z-50 glass-nav border-b border-[#123524]/10 dark:border-white/10">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single clean wordmark */}
        <Link
          to="/"
          className="font-display text-xl font-bold tracking-tight text-[#123524] dark:text-[#EEF6F0] whitespace-nowrap shrink-0"
        >
          FreshGuard
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#2F4F3E] dark:text-[#C8DDD0]"
        >
          <a
            href={sectionHref('#how-it-works')}
            className="hover:text-[#2E8B57] dark:hover:text-[#98FB98] transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <a
            href={sectionHref('#products')}
            className="hover:text-[#2E8B57] dark:hover:text-[#98FB98] transition-colors whitespace-nowrap shrink-0"
          >
            Food Products
          </a>
          <a
            href={sectionHref('#features')}
            className="hover:text-[#2E8B57] dark:hover:text-[#98FB98] transition-colors whitespace-nowrap shrink-0"
          >
            Features
          </a>
          <a
            href={sectionHref('#contact')}
            className="hover:text-[#2E8B57] dark:hover:text-[#98FB98] transition-colors whitespace-nowrap shrink-0"
          >
            Contact
          </a>
          {!user && (
            <Link
              to="/login"
              className="hover:text-[#2E8B57] dark:hover:text-[#98FB98] transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </Link>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <Link
              to={dashboardPath}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] transition-colors whitespace-nowrap shrink-0"
            >
              {user.role === 'admin' ? 'Admin Dashboard' : 'My Dashboard'}
            </Link>
          ) : (
            <Link
              to="/register"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold rounded-lg bg-[#123524] dark:bg-[#2E8B57] text-[#FFFDF5] hover:bg-[#2E8B57] dark:hover:bg-[#228B22] transition-colors whitespace-nowrap shrink-0"
            >
              Register
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#123524] dark:text-[#EEF6F0] hover:bg-[#123524]/5 dark:hover:bg-white/10 transition-colors"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#123524]/10 dark:border-white/10 bg-[#FFFDF5]/95 dark:bg-[#0B1A13]/95 px-5 py-4 flex flex-col gap-1">
          {[
            { label: 'About', href: sectionHref('#about') },
            { label: 'How It Works', href: sectionHref('#how-it-works') },
            { label: 'Food Products', href: sectionHref('#products') },
            { label: 'Features', href: sectionHref('#features') },
            { label: 'Contact Us', href: sectionHref('#contact') },
          ].map((item) => (
            <a
              key={item.label}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="py-2.5 text-sm font-medium text-[#123524] dark:text-[#EEF6F0] border-b border-[#123524]/5 dark:border-white/5"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-3 flex items-center gap-3">
            {user ? (
              <Link
                to={dashboardPath}
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white"
              >
                {user.role === 'admin' ? 'Admin Dashboard' : 'My Dashboard'}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center py-2.5 text-sm font-semibold rounded-lg border border-[#123524]/20 dark:border-white/20 text-[#123524] dark:text-[#EEF6F0]"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center py-2.5 text-sm font-semibold rounded-lg bg-[#123524] dark:bg-[#2E8B57] text-white"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
