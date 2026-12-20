import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  LayoutDashboard,
  Mail,
  Package,
  Pencil,
  PlusCircle,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Upload,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { DashboardLayout, SidebarNavItem } from '../components/DashboardLayout';
import { CountdownBadge } from '../components/CountdownBadge';
import { EmptyState } from '../components/EmptyState';
import { ExpiryCalendar } from '../components/ExpiryCalendar';
import { ProductCard } from '../components/ProductCard';
import { ProductDetailModal } from '../components/ProductDetailModal';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import {
  EmailLogItem,
  FoodCategory,
  FoodProduct,
  InventoryItem,
  NotificationItem,
  UserSettings,
} from '../types';
import { PRESET_PRODUCT_IMAGES, UNIT_OPTIONS } from '../utils/constants';
import {
  formatDateTimeIST,
  formatReadableDate,
  getTodayDateInputIST,
  readFileAsDataUrl,
} from '../utils/expiry';

const emptyInventoryForm = {
  productId: '' as string,
  productName: '',
  image: PRESET_PRODUCT_IMAGES[0].url,
  category: 'Fruits',
  quantity: 1,
  unit: 'pcs',
  purchaseDate: getTodayDateInputIST(),
  expiryDate: getTodayDateInputIST(),
  storageInstructions: 'Keep refrigerated or in a cool dry place.',
  notes: '',
};

export function CustomerDashboard() {
  const { user, logout, updateUserLocal } = useAuth();
  const { setTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [summary, setSummary] = useState<{
    stats: Record<string, number>;
    categoryBreakdown: Array<{ category: string; count: number }>;
    calendarMap: Record<string, InventoryItem[]>;
    upcomingReminders: InventoryItem[];
  } | null>(null);

  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [invSearch, setInvSearch] = useState('');
  const [invCategory, setInvCategory] = useState('All');

  const [catalogProducts, setCatalogProducts] = useState<FoodProduct[]>([]);
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [exploreSearch, setExploreSearch] = useState('');
  const [exploreCategory, setExploreCategory] = useState('All');
  const [detailProduct, setDetailProduct] = useState<FoodProduct | null>(null);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLogItem[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [invForm, setInvForm] = useState({ ...emptyInventoryForm });
  const [savingInv, setSavingInv] = useState(false);
  const [checkingReminders, setCheckingReminders] = useState(false);

  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    mobile: user?.mobile || '',
    address: user?.address || '',
    profileImage: user?.profileImage || '',
  });

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, invRes, catRes, prodRes, notRes, setRes] = await Promise.all([
        apiRequest('/api/inventory/summary'),
        apiRequest('/api/inventory'),
        apiRequest('/api/products/categories'),
        apiRequest('/api/products'),
        apiRequest('/api/notifications'),
        apiRequest('/api/notifications/settings'),
      ]);
      setSummary(sumRes);
      setInventory(invRes.items);
      setCategories(catRes.categories);
      setCatalogProducts(prodRes.products);
      setNotifications(notRes.notifications);
      setEmailLogs(notRes.emailLogs);
      setSettings(setRes.settings);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        fullName: user.fullName || '',
        mobile: user.mobile || '',
        address: user.address || '',
        profileImage: user.profileImage || '',
      });
    }
  }, [user]);

  // Support clicking "Add to My Inventory" from the Home page
  useEffect(() => {
    const state = location.state as { addProductId?: string } | null;
    if (state?.addProductId && catalogProducts.length > 0) {
      const match = catalogProducts.find((p) => p._id === state.addProductId);
      if (match) {
        openAddFromCatalog(match);
        setTab('explore');
        navigate(location.pathname, { replace: true, state: null });
      }
    }
  }, [location.state, catalogProducts, location.pathname, navigate]);

  function openAddFromCatalog(product: FoodProduct) {
    setEditingItemId(null);
    setInvForm({
      productId: product._id,
      productName: product.productName,
      image: product.image || PRESET_PRODUCT_IMAGES[0].url,
      category: product.category,
      quantity: 1,
      unit: product.unit || 'pcs',
      purchaseDate: getTodayDateInputIST(),
      expiryDate: product.expiryDate || getTodayDateInputIST(),
      storageInstructions: product.storageInstructions,
      notes: '',
    });
    setAddModalOpen(true);
  }

  function openEditInventory(item: InventoryItem) {
    setEditingItemId(item._id);
    setInvForm({
      productId: item.productId || '',
      productName: item.productName,
      image: item.image || PRESET_PRODUCT_IMAGES[0].url,
      category: item.category,
      quantity: item.quantity,
      unit: item.unit,
      purchaseDate: item.purchaseDate || getTodayDateInputIST(),
      expiryDate: item.expiryDate,
      storageInstructions: item.storageInstructions || '',
      notes: item.notes || '',
    });
    setAddModalOpen(true);
  }

  async function handleSaveInventory(e: React.FormEvent) {
    e.preventDefault();
    setSavingInv(true);
    try {
      const payload = {
        ...invForm,
        productId: invForm.productId || null,
        quantity: Number(invForm.quantity),
        purchaseDate: invForm.purchaseDate || null,
      };
      if (editingItemId) {
        await apiRequest(`/api/inventory/${editingItemId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Inventory item updated.', 'success');
      } else {
        await apiRequest('/api/inventory', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Added to your personal food inventory!', 'success');
      }
      setAddModalOpen(false);
      setEditingItemId(null);
      setInvForm({ ...emptyInventoryForm });
      await refreshAll();
      if (tab === 'add') setTab('inventory');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save item.', 'error');
    } finally {
      setSavingInv(false);
    }
  }

  async function handleMarkConsumed(item: InventoryItem) {
    try {
      const nextStatus = item.inventoryStatus === 'consumed' ? 'active' : 'consumed';
      await apiRequest(`/api/inventory/${item._id}`, {
        method: 'PUT',
        body: JSON.stringify({ inventoryStatus: nextStatus }),
      });
      showToast(
        nextStatus === 'consumed'
          ? `Marked "${item.productName}" consumed before waste!`
          : `Restored "${item.productName}" to active inventory.`,
        'success'
      );
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  }

  async function handleDeleteItem(item: InventoryItem) {
    if (!window.confirm(`Remove "${item.productName}" from your inventory?`)) return;
    try {
      await apiRequest(`/api/inventory/${item._id}`, { method: 'DELETE' });
      showToast('Item removed from your inventory.', 'success');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  }

  async function handleCheckReminders() {
    setCheckingReminders(true);
    try {
      const res = await apiRequest<{ summary: any }>('/api/inventory/check-reminders', {
        method: 'POST',
      });
      showToast(
        `Checked ${res.summary.checkedItems} item(s)`,
        'info',
        `${res.summary.triggeredNotifications} new alert(s) · ${res.summary.skippedDuplicates} duplicate(s) prevented`
      );
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Check failed.', 'error');
    } finally {
      setCheckingReminders(false);
    }
  }

  async function handleMarkAllRead() {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      await refreshAll();
    } catch {
      // Ignore silently
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest<{ user: any }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(profileForm),
      });
      if (res.user) updateUserLocal(res.user);
      showToast('Profile updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Profile update failed.', 'error');
    }
  }

  async function handleUploadProfileImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await apiRequest<{ url: string }>('/api/products/upload-image', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      setProfileForm((prev) => ({ ...prev, profileImage: res.url }));
      showToast('Photo uploaded. Click Save Profile to apply.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    try {
      await apiRequest('/api/notifications/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      if (settings.themePreference === 'dark' || settings.themePreference === 'light') {
        setTheme(settings.themePreference);
      }
      showToast('Notification preferences saved.', 'success');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save preferences.', 'error');
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  const expiringSoonItems = inventory.filter((i) =>
    ['expiring_7', 'expiring_3', 'expiring_1', 'expiring_today'].includes(i.expiryStatus)
  );
  const expiredItems = inventory.filter(
    (i) => i.expiryStatus === 'expired' || i.inventoryStatus === 'discarded'
  );

  const filteredInventory = inventory
    .filter((i) => (invCategory === 'All' ? true : i.category === invCategory))
    .filter((i) =>
      invSearch.trim()
        ? i.productName.toLowerCase().includes(invSearch.toLowerCase()) ||
          i.category.toLowerCase().includes(invSearch.toLowerCase())
        : true
    );

  const filteredCatalog = catalogProducts
    .filter((p) => (exploreCategory === 'All' ? true : p.category === exploreCategory))
    .filter((p) =>
      exploreSearch.trim()
        ? p.productName.toLowerCase().includes(exploreSearch.toLowerCase()) ||
          p.description.toLowerCase().includes(exploreSearch.toLowerCase())
        : true
    );

  const sidebarItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'explore', label: 'Explore Food Products', icon: <Compass className="h-4 w-4" /> },
    { id: 'inventory', label: 'My Food Inventory', icon: <Package className="h-4 w-4" /> },
    { id: 'add', label: 'Add My Food', icon: <PlusCircle className="h-4 w-4" /> },
    { id: 'calendar', label: 'Expiry Calendar', icon: <Calendar className="h-4 w-4" /> },
    {
      id: 'expiring-soon',
      label: 'Expiring Soon',
      icon: <Clock className="h-4 w-4" />,
      badgeCount: expiringSoonItems.length,
    },
    {
      id: 'expired',
      label: 'Expired Products',
      icon: <XCircle className="h-4 w-4" />,
      badgeCount: expiredItems.length,
    },
    {
      id: 'notifications',
      label: 'Email Notifications',
      icon: <Mail className="h-4 w-4" />,
      badgeCount: summary?.stats?.unreadNotifications || 0,
    },
    { id: 'stats', label: 'Food Waste Statistics', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'profile', label: 'My Profile', icon: <User className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const pageTitles: Record<string, string> = {
    overview: 'My FreshGuard Dashboard',
    explore: 'Explore Food Products',
    inventory: 'My Food Inventory',
    add: 'Add My Food',
    calendar: 'Expiry Calendar',
    'expiring-soon': 'Expiring Soon',
    expired: 'Expired Products',
    notifications: 'Email Notifications',
    stats: 'Food Waste Statistics',
    profile: 'My Profile',
    settings: 'Settings',
  };

  function renderInventoryTable(rows: InventoryItem[]) {
    if (rows.length === 0) {
      return (
        <EmptyState
          title="No food items in this list"
          description="Explore the catalog or add your own groceries to monitor expiry dates and receive reminders."
          actionLabel="Add My Food"
          onAction={() => {
            setEditingItemId(null);
            setInvForm({ ...emptyInventoryForm });
            setTab('add');
          }}
        />
      );
    }

    return (
      <div className="rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[#5B7566] dark:text-[#9CB7A7] border-b border-[#123524]/10 dark:border-white/10">
                <th className="px-5 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Quantity</th>
                <th className="px-4 py-3 font-medium">Expiry Date</th>
                <th className="px-4 py-3 font-medium">Countdown</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#123524]/6 dark:divide-white/6">
              {rows.map((item) => (
                <tr key={item._id} className="hover:bg-[#F7FAF5] dark:hover:bg-white/5">
                  <td className="px-5 py-3 font-semibold">{item.productName}</td>
                  <td className="px-4 py-3 text-xs text-[#4C6B59] dark:text-[#A4C0B0]">{item.category}</td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums">{formatReadableDate(item.expiryDate)}</td>
                  <td className="px-4 py-3">
                    <CountdownBadge status={item.expiryStatus} label={item.countdownLabel} />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleMarkConsumed(item)}
                        aria-label={`Mark ${item.productName} consumed`}
                        title={item.inventoryStatus === 'consumed' ? 'Restore to active' : 'Mark consumed'}
                        className="p-1.5 rounded-lg text-[#2E8B57] dark:text-[#98FB98] hover:bg-[#2E8B57]/10"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditInventory(item)}
                        aria-label={`Edit ${item.productName}`}
                        className="p-1.5 rounded-lg hover:bg-[#123524]/10 dark:hover:bg-white/10"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item)}
                        aria-label={`Delete ${item.productName}`}
                        className="p-1.5 rounded-lg text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout
      roleLabel="Customer Kitchen Workspace"
      title={pageTitles[tab] || 'Dashboard'}
      items={sidebarItems}
      activeTab={tab}
      onSelectTab={setTab}
      onLogout={handleLogout}
      notifications={notifications}
      onMarkAllRead={handleMarkAllRead}
    >
      {loading && !summary ? (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-24 rounded-2xl bg-white dark:bg-[#11261C] border border-[#123524]/10 dark:border-white/10 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* 1. OVERVIEW */}
          {tab === 'overview' && summary && (
            <div className="space-y-6">
              {/* Smart contextual alert banner */}
              {summary.stats.expiredCount > 0 ? (
                <div className="p-4 rounded-xl border border-[#DC2626]/30 bg-[#FEECEB] dark:bg-[#311515] text-sm text-[#991B1B] dark:text-[#FCA5A5] flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 font-medium">
                    <XCircle className="h-4 w-4 shrink-0" />
                    <span>
                      {summary.stats.expiredCount} product(s) have expired. Please review and remove them from your active inventory.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('expired')}
                    className="text-xs font-semibold underline whitespace-nowrap shrink-0"
                  >
                    Review
                  </button>
                </div>
              ) : summary.stats.expiringTodayCount > 0 ? (
                <div className="p-4 rounded-xl border border-[#DC2626]/30 bg-[#FFF0EE] dark:bg-[#321916] text-sm text-[#B91C1C] dark:text-[#FCA5A5] flex items-center gap-2 font-medium">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{summary.stats.expiringTodayCount} product(s) expire today. Take action now!</span>
                </div>
              ) : summary.stats.expiringTomorrowCount > 0 ? (
                <div className="p-4 rounded-xl border border-[#EA580C]/30 bg-[#FFF4EB] dark:bg-[#2F1D10] text-sm text-[#9A3412] dark:text-[#FFA94D] flex items-center gap-2 font-medium">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{summary.stats.expiringTomorrowCount} product(s) expire tomorrow. Don’t forget to use them!</span>
                </div>
              ) : summary.stats.expiringSoonCount > 0 ? (
                <div className="p-4 rounded-xl border border-[#D97706]/30 bg-[#FFF9E6] dark:bg-[#2A2310] text-sm text-[#92600A] dark:text-[#FFD166] flex items-center gap-2 font-medium">
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>{summary.stats.expiringSoonCount} product(s) expire within the next 7 days. Plan to consume them soon.</span>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-[#2E8B57]/25 bg-[#EEF8F0] dark:bg-[#132C1E] text-sm text-[#123524] dark:text-[#98FB98] flex items-center gap-2 font-medium">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Your food is fresh! Keep maintaining your healthy food inventory.</span>
                </div>
              )}

              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Tracked', value: summary.stats.totalManaged },
                  { label: 'Fresh Products', value: summary.stats.freshCount },
                  { label: 'Expiring Soon', value: summary.stats.expiringSoonCount },
                  { label: 'Expiring Today', value: summary.stats.expiringTodayCount },
                  { label: 'Expired', value: summary.stats.expiredCount },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-5 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C]"
                  >
                    <p className="text-xs text-[#4C6B59] dark:text-[#9CB7A7]">{stat.label}</p>
                    <p className="mt-2 font-display text-2xl font-bold tabular-nums">{stat.value}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setTab('explore')}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22]"
                >
                  Explore Food Products
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingItemId(null);
                    setInvForm({ ...emptyInventoryForm });
                    setTab('add');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                >
                  Add Personal Food
                </button>
                <button
                  type="button"
                  onClick={handleCheckReminders}
                  disabled={checkingReminders}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C] inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checkingReminders ? 'animate-spin' : ''}`} />
                  <span>Check Expiry Reminders</span>
                </button>
              </div>

              <div>
                <h2 className="font-display text-lg font-bold mb-3">Upcoming Expiry Reminders (Next 7 Days)</h2>
                {renderInventoryTable(summary.upcomingReminders)}
              </div>
            </div>
          )}

          {/* 2. EXPLORE FOOD PRODUCTS (ADMIN CATALOG) */}
          {tab === 'explore' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row gap-3 justify-between">
                <div className="relative flex-1 max-w-sm">
                  <Search className="h-4 w-4 text-[#5B7566] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={exploreSearch}
                    onChange={(e) => setExploreSearch(e.target.value)}
                    placeholder="Search catalog products..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                  />
                </div>
                <select
                  aria-label="Filter catalog category"
                  value={exploreCategory}
                  onChange={(e) => setExploreCategory(e.target.value)}
                  className="px-3 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                >
                  <option value="All">All Categories</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              {filteredCatalog.length === 0 ? (
                <EmptyState
                  title="No catalog products available yet"
                  description="Once the administrator publishes food products, you can add them directly to your personal inventory here."
                  actionLabel="Add Personal Food Instead"
                  onAction={() => setTab('add')}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredCatalog.map((product) => (
                    <ProductCard
                      key={product._id}
                      product={product}
                      onViewDetails={setDetailProduct}
                      primaryActionLabel="Add to My Inventory"
                      onPrimaryAction={openAddFromCatalog}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. MY FOOD INVENTORY */}
          {tab === 'inventory' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row gap-3 justify-between">
                <div className="flex flex-wrap gap-2.5 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="h-4 w-4 text-[#5B7566] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={invSearch}
                      onChange={(e) => setInvSearch(e.target.value)}
                      placeholder="Search my inventory..."
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                    />
                  </div>
                  <select
                    aria-label="Filter my inventory category"
                    value={invCategory}
                    onChange={(e) => setInvCategory(e.target.value)}
                    className="px-3 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                  >
                    <option value="All">All Categories</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingItemId(null);
                    setInvForm({ ...emptyInventoryForm });
                    setTab('add');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2E8B57] text-white whitespace-nowrap shrink-0"
                >
                  Add My Food
                </button>
              </div>
              {renderInventoryTable(filteredInventory)}
            </div>
          )}

          {/* 4. ADD MY FOOD */}
          {tab === 'add' && (
            <form
              onSubmit={handleSaveInventory}
              className="max-w-2xl rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-6 sm:p-8 space-y-4"
            >
              <h2 className="font-display text-xl font-bold">Add Food Item to My Inventory</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="my-name" className="block text-xs font-semibold mb-1.5">Product Name</label>
                  <input
                    id="my-name"
                    required
                    value={invForm.productName}
                    onChange={(e) => setInvForm({ ...invForm, productName: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                    placeholder="Fresh Spinach Bunch"
                  />
                </div>
                <div>
                  <label htmlFor="my-cat" className="block text-xs font-semibold mb-1.5">Category</label>
                  <select
                    id="my-cat"
                    value={invForm.category}
                    onChange={(e) => setInvForm({ ...invForm, category: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="my-qty" className="block text-xs font-semibold mb-1.5">Quantity</label>
                  <input
                    id="my-qty"
                    type="number"
                    required
                    min="0.1"
                    step="0.1"
                    value={invForm.quantity}
                    onChange={(e) => setInvForm({ ...invForm, quantity: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="my-unit" className="block text-xs font-semibold mb-1.5">Unit</label>
                  <select
                    id="my-unit"
                    value={invForm.unit}
                    onChange={(e) => setInvForm({ ...invForm, unit: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="my-purchase" className="block text-xs font-semibold mb-1.5">Purchase Date</label>
                  <input
                    id="my-purchase"
                    type="date"
                    value={invForm.purchaseDate}
                    onChange={(e) => setInvForm({ ...invForm, purchaseDate: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  />
                </div>
                <div>
                  <label htmlFor="my-expiry" className="block text-xs font-semibold mb-1.5">Expiry Date</label>
                  <input
                    id="my-expiry"
                    type="date"
                    required
                    value={invForm.expiryDate}
                    onChange={(e) => setInvForm({ ...invForm, expiryDate: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="my-notes" className="block text-xs font-semibold mb-1.5">Storage / Notes (Optional)</label>
                <input
                  id="my-notes"
                  value={invForm.notes}
                  onChange={(e) => setInvForm({ ...invForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  placeholder="Top shelf of refrigerator"
                />
              </div>

              <button
                type="submit"
                disabled={savingInv}
                className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] disabled:opacity-60"
              >
                {savingInv ? 'Saving...' : 'Save to My Inventory'}
              </button>
            </form>
          )}

          {/* 5. EXPIRY CALENDAR */}
          {tab === 'calendar' && summary && (
            <ExpiryCalendar
              calendarMap={summary.calendarMap}
              onSelectItem={openEditInventory}
            />
          )}

          {/* 6. EXPIRING SOON */}
          {tab === 'expiring-soon' && renderInventoryTable(expiringSoonItems)}

          {/* 7. EXPIRED PRODUCTS */}
          {tab === 'expired' && renderInventoryTable(expiredItems)}

          {/* 8. NOTIFICATIONS & EMAIL HISTORY */}
          {tab === 'notifications' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#3D5C4B] dark:text-[#B5CEC0]">
                  Only notifications belonging to your account are shown here.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCheckReminders}
                    disabled={checkingReminders}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C] inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${checkingReminders ? 'animate-spin' : ''}`} />
                    <span>Check Now</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#2E8B57] text-white"
                  >
                    Mark All Read
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] divide-y divide-[#123524]/6 dark:divide-white/6">
                {notifications.length === 0 ? (
                  <p className="p-6 text-sm text-[#5B7566] dark:text-[#9CB7A7]">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div key={n._id} className="px-5 py-4 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-sm">{n.productName}</p>
                        <p className="text-xs text-[#3D5C4B] dark:text-[#B5CEC0] mt-0.5">{n.message}</p>
                        <p className="text-[11px] text-[#5B7566] dark:text-[#9CB7A7] mt-1 tabular-nums">
                          {n.notificationType} · Email status: {n.emailStatus} · {formatDateTimeIST(n.createdAt)}
                        </p>
                      </div>
                      {!n.isRead && (
                        <span className="text-xs font-semibold text-[#2E8B57] dark:text-[#98FB98]">Unread</span>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#123524]/8 dark:border-white/8 font-display text-base font-bold">
                  Email Delivery History
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-[#5B7566] dark:text-[#9CB7A7] border-b border-[#123524]/8 dark:border-white/8">
                        <th className="px-5 py-3 font-medium">Subject</th>
                        <th className="px-4 py-3 font-medium">Stage</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-5 py-3 font-medium text-right">Sent (IST)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#123524]/6 dark:divide-white/6">
                      {emailLogs.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-5 py-6 text-center text-[#5B7566]">No email logs yet.</td>
                        </tr>
                      ) : (
                        emailLogs.map((l) => (
                          <tr key={l._id}>
                            <td className="px-5 py-3 font-medium">{l.subject}</td>
                            <td className="px-4 py-3 font-mono">{l.reminderStage}</td>
                            <td className="px-4 py-3 font-semibold">{l.deliveryStatus}</td>
                            <td className="px-5 py-3 text-right tabular-nums">{formatDateTimeIST(l.sentAt)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 9. FOOD WASTE STATISTICS */}
          {tab === 'stats' && summary && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Products Managed', value: summary.stats.totalManaged },
                  { label: 'Consumed Before Expiry', value: summary.stats.consumedCount },
                  { label: 'Expired Items', value: summary.stats.expiredCount },
                  { label: 'Waste Reduction Rate', value: `${summary.stats.wasteReductionPercent}%` },
                ].map((s) => (
                  <div key={s.label} className="p-5 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C]">
                    <p className="text-xs text-[#4C6B59] dark:text-[#9CB7A7]">{s.label}</p>
                    <p className="mt-2 font-display text-2xl font-bold tabular-nums">{s.value}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-6">
                <h2 className="font-display text-base font-bold mb-1">Inventory by Category</h2>
                <p className="text-xs text-[#5B7566] dark:text-[#9CB7A7] mb-4">
                  Estimated food saved from waste: <strong className="tabular-nums">{summary.stats.estimatedKgSaved} kg</strong>
                </p>
                <div className="h-64">
                  {summary.categoryBreakdown.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-[#5B7566]">
                      Log items in your inventory to generate waste reduction charts.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={summary.categoryBreakdown}>
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                        <XAxis dataKey="category" fontSize={12} />
                        <YAxis allowDecimals={false} fontSize={12} />
                        <Tooltip />
                        <Bar dataKey="count" name="Items" fill="#2E8B57" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 10. PROFILE */}
          {tab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="max-w-xl rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-6 sm:p-8 space-y-4"
            >
              <div className="flex items-center gap-4 pb-4 border-b border-[#123524]/10 dark:border-white/10">
                <div className="w-16 h-16 rounded-full bg-[#EAF5EC] dark:bg-[#183827] overflow-hidden flex items-center justify-center shrink-0">
                  {profileForm.profileImage ? (
                    <img src={profileForm.profileImage} alt={profileForm.fullName} className="w-full h-full object-cover" />
                  ) : (
                    <User className="h-7 w-7 text-[#2E8B57] dark:text-[#98FB98]" />
                  )}
                </div>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#123524]/15 dark:border-white/15 cursor-pointer hover:bg-[#123524]/5">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Photo</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUploadProfileImage} className="sr-only" />
                </label>
              </div>
              <div>
                <label htmlFor="prof-name" className="block text-xs font-semibold mb-1.5">Full Name</label>
                <input
                  id="prof-name"
                  required
                  value={profileForm.fullName}
                  onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                />
              </div>
              <div>
                <label htmlFor="prof-mobile" className="block text-xs font-semibold mb-1.5">Mobile Number</label>
                <input
                  id="prof-mobile"
                  required
                  value={profileForm.mobile}
                  onChange={(e) => setProfileForm({ ...profileForm, mobile: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                />
              </div>
              <div>
                <label htmlFor="prof-address" className="block text-xs font-semibold mb-1.5">Address</label>
                <input
                  id="prof-address"
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                />
              </div>
              <button type="submit" className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white">
                Save Profile
              </button>
            </form>
          )}

          {/* 11. SETTINGS */}
          {tab === 'settings' && settings && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-xl rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-6 sm:p-8 space-y-4"
            >
              <h2 className="font-display text-lg font-bold">Email Reminder Preferences</h2>
              {[
                { key: 'emailRemindersEnabled', label: 'Enable automatic email expiry reminders' },
                { key: 'remind7Days', label: '7 days before expiry (First reminder)' },
                { key: 'remind3Days', label: '3 days before expiry (Second reminder)' },
                { key: 'remind1Day', label: '1 day before expiry (Urgent reminder)' },
                { key: 'remindOnExpiryDay', label: 'On expiry day (Final alert)' },
                { key: 'remindAfterExpiry', label: 'After expiry notification' },
              ].map((row) => (
                <label key={row.key} className="flex items-center gap-3 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean((settings as any)[row.key])}
                    onChange={(e) =>
                      setSettings({ ...settings, [row.key]: e.target.checked } as UserSettings)
                    }
                    className="accent-[#2E8B57]"
                  />
                  <span>{row.label}</span>
                </label>
              ))}

              <div className="pt-2">
                <label htmlFor="pref-theme" className="block text-xs font-semibold mb-1.5">Theme Preference</label>
                <select
                  id="pref-theme"
                  value={settings.themePreference}
                  onChange={(e) =>
                    setSettings({ ...settings, themePreference: e.target.value as UserSettings['themePreference'] })
                  }
                  className="px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                >
                  <option value="light">Light Mode</option>
                  <option value="dark">Dark Mode</option>
                </select>
              </div>

              <button type="submit" className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white">
                Save Preferences
              </button>
            </form>
          )}
        </>
      )}

      {/* Modal: Add from catalog / Edit personal inventory item */}
      {addModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1A13]/60 backdrop-blur-sm"
          onClick={() => setAddModalOpen(false)}
        >
          <form
            onSubmit={handleSaveInventory}
            className="w-full max-w-lg rounded-2xl bg-[#FFFDF5] dark:bg-[#11261C] border border-[#123524]/15 dark:border-white/15 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">
                {editingItemId ? 'Edit Inventory Item' : 'Add to My Inventory'}
              </h2>
              <button
                type="button"
                aria-label="Close inventory form"
                onClick={() => setAddModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#123524]/10 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Product Name</label>
              <input
                required
                value={invForm.productName}
                onChange={(e) => setInvForm({ ...invForm, productName: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Quantity</label>
                <input
                  type="number"
                  required
                  min="0.1"
                  step="0.1"
                  value={invForm.quantity}
                  onChange={(e) => setInvForm({ ...invForm, quantity: Number(e.target.value) })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Unit</label>
                <select
                  value={invForm.unit}
                  onChange={(e) => setInvForm({ ...invForm, unit: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                >
                  {UNIT_OPTIONS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Purchase Date</label>
                <input
                  type="date"
                  value={invForm.purchaseDate}
                  onChange={(e) => setInvForm({ ...invForm, purchaseDate: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Expiry Date</label>
                <input
                  type="date"
                  required
                  value={invForm.expiryDate}
                  onChange={(e) => setInvForm({ ...invForm, expiryDate: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#123524]/15 dark:border-white/15"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingInv}
                className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22]"
              >
                {savingInv ? 'Saving...' : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ProductDetailModal
        product={detailProduct}
        onClose={() => setDetailProduct(null)}
        onAddToInventory={openAddFromCatalog}
      />
    </DashboardLayout>
  );
}
