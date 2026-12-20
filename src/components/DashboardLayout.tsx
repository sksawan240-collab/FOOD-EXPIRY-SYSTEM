import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { NotificationItem } from '../types';
import { formatDateTimeIST } from '../utils/expiry';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badgeCount?: number;
}

interface DashboardLayoutProps {
  roleLabel: string;
  title: string;
  items: SidebarNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  onLogout: () => void;
  notifications?: NotificationItem[];
  onMarkAllRead?: () => void;
  children: React.ReactNode;
}

export function DashboardLayout({
  roleLabel,
  title,
  items,
  activeTab,
  onSelectTab,
  onLogout,
  notifications = [],
  onMarkAllRead,
  children,
}: DashboardLayoutProps) {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#123524] dark:bg-[#08150F] text-[#E6F2EA]">
      <div className="h-16 px-6 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link to="/" className="font-display text-xl font-bold tracking-tight text-[#FFFDF5] whitespace-nowrap">
          FreshGuard
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 text-white/80 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-6 py-4 border-b border-white/10">
        <p className="text-xs font-medium text-[#98FB98]">{roleLabel}</p>
        <p className="text-sm font-semibold text-white truncate mt-0.5">{user?.fullName}</p>
        <p className="text-xs text-white/65 truncate">{user?.email}</p>
      </div>

      <nav aria-label="Dashboard navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setDrawerOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                active
                  ? 'bg-[#2E8B57] text-white'
                  : 'text-[#DCEBE1] hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span className="text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded bg-[#FFD166] text-[#123524] shrink-0">
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 shrink-0">
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-[#FFD166] hover:bg-white/10 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7FAF5] dark:bg-[#0B1A13] text-[#123524] dark:text-[#EEF6F0]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-[#08150F]/60 backdrop-blur-sm no-print"
          onClick={() => setDrawerOpen(false)}
        >
          <aside className="w-[272px] h-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 border-b border-[#123524]/10 dark:border-white/10 glass-nav flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open sidebar navigation"
              className="lg:hidden p-2 rounded-lg hover:bg-[#123524]/5 dark:hover:bg-white/10"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-lg sm:text-xl font-bold truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="w-9 h-9 rounded-lg inline-flex items-center justify-center border border-[#123524]/12 dark:border-white/15 hover:bg-[#123524]/5 dark:hover:bg-white/10 transition-colors"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((prev) => !prev)}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative w-9 h-9 rounded-lg inline-flex items-center justify-center border border-[#123524]/12 dark:border-white/15 hover:bg-[#123524]/5 dark:hover:bg-white/10 transition-colors"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#123524]/12 dark:border-white/15 bg-[#FFFDF5] dark:bg-[#11261C] shadow-xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-[#123524]/10 dark:border-white/10 flex items-center justify-between">
                    <span className="text-xs font-semibold">Recent Notifications</span>
                    {unreadCount > 0 && onMarkAllRead && (
                      <button
                        type="button"
                        onClick={() => {
                          onMarkAllRead();
                        }}
                        className="text-xs font-medium text-[#2E8B57] dark:text-[#98FB98] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#123524]/6 dark:divide-white/6">
                    {notifications.length === 0 ? (
                      <div className="p-5 text-xs text-center text-[#5B7566] dark:text-[#9CB7A7]">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <div
                          key={n._id}
                          className={`px-4 py-3 text-xs ${
                            n.isRead ? 'opacity-75' : 'bg-[#2E8B57]/5 dark:bg-[#2E8B57]/15'
                          }`}
                        >
                          <p className="font-semibold text-[#123524] dark:text-[#EEF6F0]">
                            {n.productName}
                          </p>
                          <p className="text-[#3D5C4B] dark:text-[#B5CEC0] mt-0.5 leading-snug">
                            {n.message}
                          </p>
                          <p className="text-[11px] text-[#5B7566] dark:text-[#8EAA9B] mt-1 tabular-nums">
                            {formatDateTimeIST(n.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
