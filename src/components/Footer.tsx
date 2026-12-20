import React from 'react';
import { Link } from 'react-router-dom';
import { Globe, Mail, MapPin, Phone, Share2 } from 'lucide-react';
import { SiteSettings } from '../types';

export function Footer({ settings }: { settings?: SiteSettings | null }) {
  const email = (settings?.contactEmail || '').trim();
  const phone = (settings?.contactPhone || '').trim();
  const address = (settings?.supportAddress || '').trim();

  return (
    <footer className="border-t border-[#123524]/10 dark:border-white/10 bg-[#F4F8F2] dark:bg-[#08130E]">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="md:col-span-1">
          <div className="font-display text-xl font-bold text-[#123524] dark:text-[#EEF6F0]">
            FreshGuard
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#3D5C4B] dark:text-[#B5CEC0]">
            Smart Food Expiry Reminder System built to help households track groceries, automate timely reminders, and prevent avoidable food waste.
          </p>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-[#123524] dark:text-[#EEF6F0] mb-3">
            Quick Links
          </h3>
          <ul className="space-y-2 text-sm text-[#3D5C4B] dark:text-[#B5CEC0]">
            <li><a href="/#about" className="hover:text-[#2E8B57] transition-colors">About FreshGuard</a></li>
            <li><a href="/#how-it-works" className="hover:text-[#2E8B57] transition-colors">How It Works</a></li>
            <li><a href="/#products" className="hover:text-[#2E8B57] transition-colors">Food Products</a></li>
            <li><a href="/#features" className="hover:text-[#2E8B57] transition-colors">Features</a></li>
            <li><Link to="/login" className="hover:text-[#2E8B57] transition-colors">Sign In</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-[#123524] dark:text-[#EEF6F0] mb-3">
            Policies
          </h3>
          <ul className="space-y-2 text-sm text-[#3D5C4B] dark:text-[#B5CEC0]">
            <li><a href="/#privacy" className="hover:text-[#2E8B57] transition-colors">Privacy Policy</a></li>
            <li><a href="/#terms" className="hover:text-[#2E8B57] transition-colors">Terms and Conditions</a></li>
            <li><Link to="/register" className="hover:text-[#2E8B57] transition-colors">Create Customer Account</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-[#123524] dark:text-[#EEF6F0] mb-3">
            Contact Information
          </h3>
          {email || phone || address ? (
            <ul className="space-y-2.5 text-sm text-[#3D5C4B] dark:text-[#B5CEC0]">
              {email && (
                <li className="flex items-start gap-2">
                  <Mail className="h-4 w-4 text-[#2E8B57] shrink-0 mt-0.5" />
                  <span>{email}</span>
                </li>
              )}
              {phone && (
                <li className="flex items-start gap-2">
                  <Phone className="h-4 w-4 text-[#2E8B57] shrink-0 mt-0.5" />
                  <span className="tabular-nums">{phone}</span>
                </li>
              )}
              {address && (
                <li className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-[#2E8B57] shrink-0 mt-0.5" />
                  <span>{address}</span>
                </li>
              )}
            </ul>
          ) : (
            <p className="text-sm text-[#4C6B59] dark:text-[#9CB7A7]">
              Reach us using the{' '}
              <a href="/#contact" className="font-semibold text-[#2E8B57] dark:text-[#98FB98] underline underline-offset-2">
                contact form
              </a>
              .
            </p>
          )}
          <div className="flex items-center gap-3 mt-4 text-[#3D5C4B] dark:text-[#B5CEC0]">
            <a href="/#contact" aria-label="FreshGuard Website" className="hover:text-[#2E8B57] transition-colors">
              <Globe className="h-4 w-4" />
            </a>
            <a href="/#contact" aria-label="Share FreshGuard" className="hover:text-[#2E8B57] transition-colors">
              <Share2 className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-[#123524]/10 dark:border-white/10">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#4C6B59] dark:text-[#9CB7A7]">
          <p>{settings?.footerNote || 'Save Food, Save Money, Save Our Planet!'}</p>
          <p>© {new Date().getFullYear()} FreshGuard. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
