import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  Download,
  FolderKanban,
  LayoutDashboard,
  Mail,
  Package,
  Pencil,
  PlusCircle,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { DashboardLayout, SidebarNavItem } from '../components/DashboardLayout';
import { CountdownBadge } from '../components/CountdownBadge';
import { EmptyState } from '../components/EmptyState';
import { ProductDetailModal } from '../components/ProductDetailModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, downloadAuthenticatedCsv } from '../lib/api';
import {
  CustomerSummary,
  EmailLogItem,
  FoodCategory,
  FoodProduct,
  SiteSettings,
} from '../types';
import { PRESET_PRODUCT_IMAGES, UNIT_OPTIONS } from '../utils/constants';
import { formatDateTimeIST, formatReadableDate, readFileAsDataUrl } from '../utils/expiry';

const CHART_COLORS = ['#2E8B57', '#FFD166', '#FFA94D', '#228B22', '#4E9A6F', '#B45309', '#C53030'];

const emptyProductForm = {
  productName: '',
  image: '',
  category: 'Fruits',
  description: '',
  manufacturingDate: '',
  purchaseDate: '',
  expiryDate: '',
  storageInstructions: 'Store in a cool, dry place or refrigerate.',
  quantity: 1,
  unit: 'kg',
  brand: '',
  isActive: true,
};

export function AdminDashboard() {
  const { logout, authStatus } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<{
    stats: Record<string, number>;
    recentProducts: FoodProduct[];
    recentContacts: Array<{ _id: string; name: string; email: string; subject: string; message: string; createdAt: string }>;
  } | null>(null);

  const [products, setProducts] = useState<FoodProduct[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [productCategory, setProductCategory] = useState('All');
  const [productSort, setProductSort] = useState('newest');
  const [detailProduct, setDetailProduct] = useState<FoodProduct | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [productForm, setProductForm] = useState({ ...emptyProductForm });
  const [savingProduct, setSavingProduct] = useState(false);

  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [catForm, setCatForm] = useState({ name: '', description: '' });
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerDetail, setSelectedCustomerDetail] = useState<any | null>(null);

  const [expiryBuckets, setExpiryBuckets] = useState<Record<string, any[]> | null>(null);
  const [emailData, setEmailData] = useState<{ smtpConfigured: boolean; logs: EmailLogItem[]; stats: Record<string, number> } | null>(null);
  const [analytics, setAnalytics] = useState<any | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [sweepBusy, setSweepBusy] = useState(false);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, pr, ca, cu, ex, em, an, st] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/products?includeInactive=true'),
        apiRequest('/api/products/categories'),
        apiRequest('/api/admin/customers'),
        apiRequest('/api/admin/expiry'),
        apiRequest('/api/admin/email-logs'),
        apiRequest('/api/admin/analytics'),
        apiRequest('/api/admin/settings'),
      ]);
      setOverview(ov);
      setProducts(pr.products);
      setCategories(ca.categories);
      setCustomers(cu.customers);
      setExpiryBuckets(ex.buckets);
      setEmailData(em);
      setAnalytics(an);
      setSiteSettings(st.settings);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin workspace.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  async function handleUploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await apiRequest<{ url: string }>('/api/products/upload-image', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      setProductForm((prev) => ({ ...prev, image: res.url }));
      showToast('Product image uploaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const payload = {
        ...productForm,
        quantity: Number(productForm.quantity),
        manufacturingDate: productForm.manufacturingDate || null,
        purchaseDate: productForm.purchaseDate || null,
        expiryDate: productForm.expiryDate || null,
      };
      if (editingId) {
        await apiRequest(`/api/products/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Product updated.', 'success');
      } else {
        await apiRequest('/api/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Product published to Home page and Customer catalog!', 'success');
      }
      setEditingId(null);
      setProductForm({ ...emptyProductForm });
      await refreshAll();
      setTab('manage-products');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save product.', 'error');
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleDeleteProduct(id: string, name: string) {
    if (!window.confirm(`Delete "${name}" from the catalog?`)) return;
    try {
      await apiRequest(`/api/products/${id}`, { method: 'DELETE' });
      showToast('Product deleted.', 'success');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  }

  function startEditProduct(p: FoodProduct) {
    setEditingId(p._id);
    setProductForm({
      productName: p.productName,
      image: p.image,
      category: p.category,
      description: p.description,
      manufacturingDate: p.manufacturingDate || '',
      purchaseDate: p.purchaseDate || '',
      expiryDate: p.expiryDate || '',
      storageInstructions: p.storageInstructions,
      quantity: p.quantity,
      unit: p.unit,
      brand: p.brand || '',
      isActive: p.isActive,
    });
    setTab('add-product');
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (editingCatId) {
        await apiRequest(`/api/products/categories/${editingCatId}`, {
          method: 'PUT',
          body: JSON.stringify(catForm),
        });
        showToast('Category updated.', 'success');
      } else {
        await apiRequest('/api/products/categories', {
          method: 'POST',
          body: JSON.stringify(catForm),
        });
        showToast('Category created.', 'success');
      }
      setCatForm({ name: '', description: '' });
      setEditingCatId(null);
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Category save failed.', 'error');
    }
  }

  async function handleDeleteCategory(id: string, name: string) {
    if (!window.confirm(`Delete category "${name}"?`)) return;
    try {
      await apiRequest(`/api/products/categories/${id}`, { method: 'DELETE' });
      showToast('Category deleted.', 'success');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  }

  async function handleToggleCustomer(c: CustomerSummary) {
    try {
      await apiRequest(`/api/admin/customers/${c._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      showToast(`${c.fullName} is now ${!c.isActive ? 'active' : 'deactivated'}.`, 'success');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  }

  async function handleInspectCustomer(id: string) {
    try {
      const details = await apiRequest(`/api/admin/customers/${id}/details`);
      setSelectedCustomerDetail(details);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load customer details.', 'error');
    }
  }

  async function handleRunReminderSweep() {
    setSweepBusy(true);
    try {
      const res = await apiRequest<{ summary: any }>('/api/admin/run-reminders', {
        method: 'POST',
      });
      const s = res.summary;
      showToast(
        `Checked ${s.checkedItems} items · ${s.triggeredNotifications} alert(s) created`,
        'success',
        `Sent: ${s.sentEmails}, Queued (no SMTP): ${s.queuedWithoutSmtp}, Skipped duplicates: ${s.skippedDuplicates}`
      );
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reminder sweep failed.', 'error');
    } finally {
      setSweepBusy(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!siteSettings) return;
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(siteSettings),
      });
      showToast('Website & scheduler settings saved.', 'success');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Settings save failed.', 'error');
    }
  }

  const sidebarItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'manage-products', label: 'Manage Food Products', icon: <Package className="h-4 w-4" /> },
    { id: 'add-product', label: 'Add Food Products', icon: <PlusCircle className="h-4 w-4" /> },
    { id: 'categories', label: 'Food Categories', icon: <FolderKanban className="h-4 w-4" /> },
    { id: 'customers', label: 'Customer Management', icon: <Users className="h-4 w-4" /> },
    {
      id: 'expiry',
      label: 'Expiry Management',
      icon: <AlertTriangle className="h-4 w-4" />,
      badgeCount: overview?.stats?.expiringSoon || 0,
    },
    { id: 'emails', label: 'Email Notifications', icon: <Mail className="h-4 w-4" /> },
    { id: 'analytics', label: 'Reports & Analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'settings', label: 'Website Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const filteredProducts = products
    .filter((p) => (productCategory === 'All' ? true : p.category === productCategory))
    .filter((p) =>
      productSearch.trim()
        ? p.productName.toLowerCase().includes(productSearch.toLowerCase()) ||
          p.brand.toLowerCase().includes(productSearch.toLowerCase())
        : true
    )
    .sort((a, b) => {
      if (productSort === 'expiry_asc') {
        return (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31');
      }
      if (productSort === 'name') return a.productName.localeCompare(b.productName);
      return b.createdAt.localeCompare(a.createdAt);
    });

  const filteredCustomers = customers.filter((c) =>
    customerSearch.trim()
      ? c.fullName.toLowerCase().includes(customerSearch.toLowerCase()) ||
        c.email.toLowerCase().includes(customerSearch.toLowerCase())
      : true
  );

  const pageTitles: Record<string, string> = {
    overview: 'Admin Overview',
    'manage-products': 'Manage Food Products',
    'add-product': editingId ? 'Edit Food Product' : 'Add Food Product',
    categories: 'Food Categories',
    customers: 'Customer Management',
    expiry: 'Expiry Management',
    emails: 'Email Notifications',
    analytics: 'Reports & Analytics',
    settings: 'Website Settings',
  };

  return (
    <DashboardLayout
      roleLabel="Administrator Workspace"
      title={pageTitles[tab] || 'Admin Dashboard'}
      items={sidebarItems}
      activeTab={tab}
      onSelectTab={(id) => {
        if (id === 'add-product' && tab !== 'add-product') {
          setEditingId(null);
          setProductForm({ ...emptyProductForm });
        }
        setTab(id);
      }}
      onLogout={handleLogout}
    >
      {loading && !overview ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white dark:bg-[#11261C] border border-[#123524]/10 dark:border-white/10 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* 1. OVERVIEW */}
          {tab === 'overview' && overview && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                {[
                  { label: 'Total Food Products', value: overview.stats.totalProducts },
                  { label: 'Registered Customers', value: overview.stats.totalCustomers },
                  { label: 'Active Products', value: overview.stats.activeProducts },
                  { label: 'Expiring Soon', value: overview.stats.expiringSoon },
                  { label: 'Expired Products', value: overview.stats.expiredProducts },
                  { label: 'Emails Sent', value: overview.stats.emailsSent },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-5 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C]"
                  >
                    <p className="text-xs text-[#4C6B59] dark:text-[#9CB7A7]">{stat.label}</p>
                    <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setProductForm({ ...emptyProductForm });
                    setTab('add-product');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] inline-flex items-center gap-1.5"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>Add Food Product</span>
                </button>
                <button
                  type="button"
                  onClick={handleRunReminderSweep}
                  disabled={sweepBusy}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C] hover:border-[#2E8B57] inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${sweepBusy ? 'animate-spin' : ''}`} />
                  <span>{sweepBusy ? 'Checking...' : 'Run Expiry Reminder Check'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#123524]/10 dark:border-white/10 flex items-center justify-between">
                    <h2 className="font-display text-base font-bold">Recently Added Products</h2>
                    <button
                      type="button"
                      onClick={() => setTab('manage-products')}
                      className="text-xs font-semibold text-[#2E8B57] dark:text-[#98FB98] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  {overview.recentProducts.length === 0 ? (
                    <div className="p-6 text-sm text-[#4C6B59] dark:text-[#A4C0B0]">
                      No catalog products yet. Click “Add Food Product” to publish your first item.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-xs text-[#5B7566] dark:text-[#9CB7A7] border-b border-[#123524]/8 dark:border-white/8">
                            <th className="px-5 py-3 font-medium">Product</th>
                            <th className="px-4 py-3 font-medium">Category</th>
                            <th className="px-4 py-3 font-medium">Expiry</th>
                            <th className="px-5 py-3 font-medium text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#123524]/6 dark:divide-white/6">
                          {overview.recentProducts.map((p) => (
                            <tr key={p._id} className="hover:bg-[#F7FAF5] dark:hover:bg-white/5">
                              <td className="px-5 py-3 font-medium">{p.productName}</td>
                              <td className="px-4 py-3 text-xs text-[#4C6B59] dark:text-[#A4C0B0]">{p.category}</td>
                              <td className="px-4 py-3 text-xs tabular-nums">{formatReadableDate(p.expiryDate)}</td>
                              <td className="px-5 py-3 text-right">
                                <CountdownBadge status={p.expiryStatus} label={p.countdownLabel || 'Fresh'} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#123524]/10 dark:border-white/10">
                    <h2 className="font-display text-base font-bold">Recent Contact Inquiries</h2>
                  </div>
                  <div className="divide-y divide-[#123524]/6 dark:divide-white/6">
                    {overview.recentContacts.length === 0 ? (
                      <div className="p-6 text-sm text-[#4C6B59] dark:text-[#A4C0B0]">
                        No contact messages received yet.
                      </div>
                    ) : (
                      overview.recentContacts.map((msg) => (
                        <div key={msg._id} className="p-4 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm">{msg.subject}</span>
                            <span className="text-[#5B7566] dark:text-[#9CB7A7] tabular-nums">
                              {formatReadableDate(msg.createdAt)}
                            </span>
                          </div>
                          <p className="text-[#4C6B59] dark:text-[#A4C0B0]">
                            {msg.name} · {msg.email}
                          </p>
                          <p className="text-[#2F4F3E] dark:text-[#C8DDD0]">{msg.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. MANAGE FOOD PRODUCTS */}
          {tab === 'manage-products' && (
            <div className="space-y-5">
              <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="h-4 w-4 text-[#5B7566] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search catalog..."
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                    />
                  </div>
                  <select
                    aria-label="Filter by category"
                    value={productCategory}
                    onChange={(e) => setProductCategory(e.target.value)}
                    className="px-3 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                  >
                    <option value="All">All Categories</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Sort products"
                    value={productSort}
                    onChange={(e) => setProductSort(e.target.value)}
                    className="px-3 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                  >
                    <option value="newest">Newest First</option>
                    <option value="expiry_asc">Expiry Date (Soonest)</option>
                    <option value="name">Name (A–Z)</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setProductForm({ ...emptyProductForm });
                    setTab('add-product');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] whitespace-nowrap shrink-0"
                >
                  Add Product
                </button>
              </div>

              {filteredProducts.length === 0 ? (
                <EmptyState
                  title="No food products found"
                  description="Publish your first catalog product and it will automatically appear on the public Home page and Customer Explore view."
                  actionLabel="Add Food Product"
                  onAction={() => setTab('add-product')}
                />
              ) : (
                <div className="rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-[#5B7566] dark:text-[#9CB7A7] border-b border-[#123524]/10 dark:border-white/10">
                          <th className="px-5 py-3 font-medium">Product</th>
                          <th className="px-4 py-3 font-medium">Category</th>
                          <th className="px-4 py-3 font-medium">Qty</th>
                          <th className="px-4 py-3 font-medium">Expiry Date</th>
                          <th className="px-4 py-3 font-medium">Status</th>
                          <th className="px-5 py-3 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#123524]/6 dark:divide-white/6">
                        {filteredProducts.map((p) => (
                          <tr key={p._id} className="hover:bg-[#F7FAF5] dark:hover:bg-white/5">
                            <td className="px-5 py-3">
                              <button
                                type="button"
                                onClick={() => setDetailProduct(p)}
                                className="font-semibold text-left hover:text-[#2E8B57] dark:hover:text-[#98FB98]"
                              >
                                {p.productName}
                              </button>
                              {p.brand && (
                                <p className="text-xs text-[#5B7566] dark:text-[#9CB7A7]">{p.brand}</p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs">{p.category}</td>
                            <td className="px-4 py-3 text-xs tabular-nums">
                              {p.quantity} {p.unit}
                            </td>
                            <td className="px-4 py-3 text-xs tabular-nums">
                              {formatReadableDate(p.expiryDate)}
                            </td>
                            <td className="px-4 py-3">
                              <CountdownBadge status={p.expiryStatus} label={p.countdownLabel || 'Fresh'} />
                            </td>
                            <td className="px-5 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={`Edit ${p.productName}`}
                                  onClick={() => startEditProduct(p)}
                                  className="p-1.5 rounded-lg hover:bg-[#123524]/8 dark:hover:bg-white/10"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${p.productName}`}
                                  onClick={() => handleDeleteProduct(p._id, p.productName)}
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
              )}
            </div>
          )}

          {/* 3. ADD / EDIT FOOD PRODUCT */}
          {tab === 'add-product' && (
            <form
              onSubmit={handleSaveProduct}
              className="max-w-3xl rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-6 sm:p-8 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">
                  {editingId ? 'Update Catalog Product' : 'Publish New Food Product'}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setProductForm({ ...emptyProductForm });
                    }}
                    className="text-xs font-semibold text-[#5B7566] hover:underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prod-name" className="block text-xs font-semibold mb-1.5">Product Name</label>
                  <input
                    id="prod-name"
                    required
                    value={productForm.productName}
                    onChange={(e) => setProductForm({ ...productForm, productName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                    placeholder="Organic Farm Milk"
                  />
                </div>
                <div>
                  <label htmlFor="prod-category" className="block text-xs font-semibold mb-1.5">Food Category</label>
                  <select
                    id="prod-category"
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="prod-desc" className="block text-xs font-semibold mb-1.5">Product Description</label>
                <textarea
                  id="prod-desc"
                  required
                  rows={3}
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  placeholder="Describe freshness, origin, and ideal household usage."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="prod-mfg" className="block text-xs font-semibold mb-1.5">Manufacturing Date</label>
                  <input
                    id="prod-mfg"
                    type="date"
                    value={productForm.manufacturingDate}
                    onChange={(e) => setProductForm({ ...productForm, manufacturingDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  />
                </div>
                <div>
                  <label htmlFor="prod-purchase" className="block text-xs font-semibold mb-1.5">Purchase Date</label>
                  <input
                    id="prod-purchase"
                    type="date"
                    value={productForm.purchaseDate}
                    onChange={(e) => setProductForm({ ...productForm, purchaseDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  />
                </div>
                <div>
                  <label htmlFor="prod-expiry" className="block text-xs font-semibold mb-1.5">Expiry Date</label>
                  <input
                    id="prod-expiry"
                    type="date"
                    value={productForm.expiryDate}
                    onChange={(e) => setProductForm({ ...productForm, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="prod-qty" className="block text-xs font-semibold mb-1.5">Quantity</label>
                  <input
                    id="prod-qty"
                    type="number"
                    min="0"
                    step="0.1"
                    value={productForm.quantity}
                    onChange={(e) => setProductForm({ ...productForm, quantity: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="prod-unit" className="block text-xs font-semibold mb-1.5">Unit</label>
                  <select
                    id="prod-unit"
                    value={productForm.unit}
                    onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="prod-brand" className="block text-xs font-semibold mb-1.5">Brand Name (Optional)</label>
                  <input
                    id="prod-brand"
                    value={productForm.brand}
                    onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                    placeholder="Enter brand name"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-storage" className="block text-xs font-semibold mb-1.5">Storage Instructions</label>
                <input
                  id="prod-storage"
                  required
                  value={productForm.storageInstructions}
                  onChange={(e) => setProductForm({ ...productForm, storageInstructions: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                />
              </div>

              <div className="space-y-2.5">
                <label htmlFor="prod-image" className="block text-xs font-semibold">Product Image</label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="prod-image"
                    value={productForm.image}
                    onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                    className="flex-1 min-w-[200px] px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                    placeholder="Paste URL or pick preset / upload"
                  />
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#123524]/15 dark:border-white/15 text-xs font-semibold cursor-pointer hover:bg-[#123524]/5 dark:hover:bg-white/10">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Image</span>
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUploadImage} className="sr-only" />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {PRESET_PRODUCT_IMAGES.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setProductForm({ ...productForm, image: preset.url })}
                      className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                        productForm.image === preset.url
                          ? 'border-[#2E8B57] bg-[#2E8B57]/10 text-[#123524] dark:text-[#98FB98] font-semibold'
                          : 'border-[#123524]/12 dark:border-white/12 text-[#4C6B59] dark:text-[#A4C0B0]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={productForm.isActive}
                  onChange={(e) => setProductForm({ ...productForm, isActive: e.target.checked })}
                  className="accent-[#2E8B57]"
                />
                <span>Active on public Home page and Customer Explore catalog</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] disabled:opacity-60"
                >
                  {savingProduct ? 'Saving...' : editingId ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </form>
          )}

          {/* 4. CATEGORIES */}
          {tab === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveCategory}
                className="lg:col-span-4 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-6 space-y-4 h-fit"
              >
                <h2 className="font-display text-lg font-bold">
                  {editingCatId ? 'Edit Category' : 'Add Food Category'}
                </h2>
                <div>
                  <label htmlFor="cat-name" className="block text-xs font-semibold mb-1.5">Category Name</label>
                  <input
                    id="cat-name"
                    required
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  />
                </div>
                <div>
                  <label htmlFor="cat-desc" className="block text-xs font-semibold mb-1.5">Description</label>
                  <textarea
                    id="cat-desc"
                    rows={3}
                    value={catForm.description}
                    onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22]"
                  >
                    {editingCatId ? 'Update' : 'Create Category'}
                  </button>
                  {editingCatId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(null);
                        setCatForm({ name: '', description: '' });
                      }}
                      className="px-3 py-2 text-xs rounded-lg border border-[#123524]/15 dark:border-white/15"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="lg:col-span-8 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] divide-y divide-[#123524]/6 dark:divide-white/6">
                {categories.map((cat) => (
                  <div key={cat._id} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-sm">{cat.name}</div>
                      <div className="text-xs text-[#4C6B59] dark:text-[#A4C0B0] mt-0.5">
                        {cat.description || 'Food taxonomy group'} ·{' '}
                        <span className="tabular-nums">{cat.productCount || 0} products</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit ${cat.name}`}
                        onClick={() => {
                          setEditingCatId(cat._id);
                          setCatForm({ name: cat.name, description: cat.description });
                        }}
                        className="p-1.5 rounded-lg hover:bg-[#123524]/8 dark:hover:bg-white/10"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${cat.name}`}
                        onClick={() => handleDeleteCategory(cat._id, cat.name)}
                        className="p-1.5 rounded-lg text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. CUSTOMERS */}
          {tab === 'customers' && (
            <div className="space-y-5">
              <div className="relative max-w-sm">
                <Search className="h-4 w-4 text-[#5B7566] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customers by name or email..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C]"
                />
              </div>

              {filteredCustomers.length === 0 ? (
                <EmptyState
                  title="No registered customers yet"
                  description="Customers who verify their email through the Register page will appear here."
                />
              ) : (
                <div className="rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-[#5B7566] dark:text-[#9CB7A7] border-b border-[#123524]/10 dark:border-white/10">
                          <th className="px-5 py-3 font-medium">Customer</th>
                          <th className="px-4 py-3 font-medium">Mobile</th>
                          <th className="px-4 py-3 font-medium">Verified</th>
                          <th className="px-4 py-3 font-medium">Inventory</th>
                          <th className="px-4 py-3 font-medium">Account</th>
                          <th className="px-5 py-3 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#123524]/6 dark:divide-white/6">
                        {filteredCustomers.map((c) => (
                          <tr key={c._id} className="hover:bg-[#F7FAF5] dark:hover:bg-white/5">
                            <td className="px-5 py-3">
                              <div className="font-semibold">{c.fullName}</div>
                              <div className="text-xs text-[#5B7566] dark:text-[#9CB7A7]">{c.email}</div>
                            </td>
                            <td className="px-4 py-3 text-xs tabular-nums">{c.mobile || '—'}</td>
                            <td className="px-4 py-3 text-xs">
                              {c.isEmailVerified ? 'Verified' : 'Pending'}
                            </td>
                            <td className="px-4 py-3 text-xs tabular-nums">
                              {c.inventoryCount} items · {c.notificationCount} logs
                            </td>
                            <td className="px-4 py-3 text-xs font-semibold">
                              {c.isActive ? (
                                <span className="text-[#2E8B57] dark:text-[#98FB98]">Active</span>
                              ) : (
                                <span className="text-[#B91C1C] dark:text-[#FCA5A5]">Deactivated</span>
                              )}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleInspectCustomer(c._id)}
                                  className="px-2.5 py-1 text-xs font-semibold rounded border border-[#123524]/15 dark:border-white/15 hover:border-[#2E8B57]"
                                >
                                  Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleCustomer(c)}
                                  className="px-2.5 py-1 text-xs font-semibold rounded border border-[#123524]/15 dark:border-white/15"
                                >
                                  {c.isActive ? 'Deactivate' : 'Activate'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6. EXPIRY MANAGEMENT */}
          {tab === 'expiry' && expiryBuckets && (
            <div className="space-y-6">
              {[
                { key: 'expired', title: 'Expired Products', accent: 'text-[#B91C1C] dark:text-[#FCA5A5]' },
                { key: 'expiringToday', title: 'Expiring Today', accent: 'text-[#DC2626] dark:text-[#FCA5A5]' },
                { key: 'expiringTomorrow', title: 'Expiring Tomorrow', accent: 'text-[#C05621] dark:text-[#FFA94D]' },
                { key: 'expiring3', title: 'Expiring in 3 Days', accent: 'text-[#B45309] dark:text-[#FFD166]' },
                { key: 'expiring7', title: 'Expiring in 7 Days', accent: 'text-[#92600A] dark:text-[#FFD166]' },
                { key: 'fresh', title: 'Fresh Products', accent: 'text-[#228B22] dark:text-[#98FB98]' },
              ].map((group) => {
                const items = expiryBuckets[group.key] || [];
                return (
                  <section
                    key={group.key}
                    className="rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] overflow-hidden"
                  >
                    <div className="px-5 py-3.5 border-b border-[#123524]/8 dark:border-white/8 flex items-center justify-between">
                      <h2 className={`font-display text-base font-bold ${group.accent}`}>{group.title}</h2>
                      <span className="text-xs font-mono tabular-nums text-[#5B7566] dark:text-[#9CB7A7]">
                        {items.length} item(s)
                      </span>
                    </div>
                    {items.length === 0 ? (
                      <p className="px-5 py-4 text-xs text-[#5B7566] dark:text-[#9CB7A7]">
                        No items currently in this expiry window.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#123524]/6 dark:divide-white/6">
                        {items.map((item) => (
                          <div key={`${item.source}-${item.id}`} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                            <div>
                              <span className="font-semibold">{item.productName}</span>
                              <span className="text-xs text-[#5B7566] dark:text-[#9CB7A7] ml-2">
                                {item.category} · {item.source} ({item.owner})
                              </span>
                            </div>
                            <div className="flex items-center gap-4 text-xs tabular-nums">
                              <span>{formatReadableDate(item.expiryDate)}</span>
                              <CountdownBadge status={item.expiryStatus} label={item.countdownLabel} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {/* 7. EMAIL NOTIFICATIONS */}
          {tab === 'emails' && emailData && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-bold">
                    Automated Daily Reminder Engine (Asia/Kolkata)
                  </h2>
                  <p className="text-xs text-[#4C6B59] dark:text-[#A4C0B0] mt-1">
                    SMTP Delivery:{' '}
                    <strong className="text-[#123524] dark:text-[#EEF6F0]">
                      {emailData.smtpConfigured
                        ? 'Configured (Nodemailer live SMTP)'
                        : 'Not configured yet (set SMTP_HOST, SMTP_USER, SMTP_PASS to deliver emails)'}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRunReminderSweep}
                  disabled={sweepBusy}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${sweepBusy ? 'animate-spin' : ''}`} />
                  <span>Run Reminder Sweep Now</span>
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total Logs', value: emailData.stats.total },
                  { label: 'Delivered (Sent)', value: emailData.stats.sent },
                  { label: 'Queued (No SMTP)', value: emailData.stats.queued },
                  { label: 'Failed', value: emailData.stats.failed },
                ].map((s) => (
                  <div key={s.label} className="p-4 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C]">
                    <p className="text-xs text-[#5B7566] dark:text-[#9CB7A7]">{s.label}</p>
                    <p className="text-xl font-bold tabular-nums mt-1">{s.value}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-[#5B7566] dark:text-[#9CB7A7] border-b border-[#123524]/10 dark:border-white/10">
                        <th className="px-5 py-3 font-medium">Recipient</th>
                        <th className="px-4 py-3 font-medium">Subject</th>
                        <th className="px-4 py-3 font-medium">Stage</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-5 py-3 font-medium text-right">Date (IST)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#123524]/6 dark:divide-white/6">
                      {emailData.logs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#5B7566] dark:text-[#9CB7A7]">
                            No email reminders have been logged yet.
                          </td>
                        </tr>
                      ) : (
                        emailData.logs.map((log) => (
                          <tr key={log._id} className="text-xs">
                            <td className="px-5 py-3 font-medium">{log.recipientEmail}</td>
                            <td className="px-4 py-3">{log.subject}</td>
                            <td className="px-4 py-3 font-mono">{log.reminderStage}</td>
                            <td className="px-4 py-3 font-semibold">{log.deliveryStatus}</td>
                            <td className="px-5 py-3 text-right tabular-nums">{formatDateTimeIST(log.sentAt)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 8. REPORTS & ANALYTICS */}
          {tab === 'analytics' && analytics && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 no-print">
                <p className="text-sm text-[#3D5C4B] dark:text-[#B5CEC0]">
                  All charts below reflect live records stored in the FreshGuard database.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadAuthenticatedCsv('/api/admin/reports/csv?type=products', 'freshguard-products-report.csv')}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C] inline-flex items-center gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Products CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadAuthenticatedCsv('/api/admin/reports/csv?type=customers', 'freshguard-customers-report.csv')}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C] inline-flex items-center gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Customers CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#2E8B57] text-white inline-flex items-center gap-1.5"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print / Save PDF</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-5">
                  <h2 className="font-display text-base font-bold mb-4">Monthly Activity</h2>
                  <div className="h-64">
                    {analytics.monthlySeries.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-[#5B7566]">
                        Add products or customers to populate monthly charts.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.monthlySeries}>
                          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                          <XAxis dataKey="month" fontSize={12} />
                          <YAxis allowDecimals={false} fontSize={12} />
                          <Tooltip />
                          <Bar dataKey="products" name="Products" fill="#2E8B57" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="customers" name="Customers" fill="#FFD166" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="reminders" name="Reminders" fill="#FFA94D" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-5">
                  <h2 className="font-display text-base font-bold mb-4">Category-Wise Distribution</h2>
                  <div className="h-64">
                    {analytics.categoryDistribution.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-[#5B7566]">
                        No category entries recorded yet.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={analytics.categoryDistribution}
                            dataKey="count"
                            nameKey="category"
                            outerRadius={90}
                            label
                          >
                            {analytics.categoryDistribution.map((_: any, i: number) => (
                              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 9. WEBSITE SETTINGS */}
          {tab === 'settings' && siteSettings && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-2xl rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white dark:bg-[#11261C] p-6 sm:p-8 space-y-5"
            >
              <div className="pb-4 border-b border-[#123524]/10 dark:border-white/10 text-xs text-[#4C6B59] dark:text-[#A4C0B0] space-y-1">
                <p>
                  Active Database Engine:{' '}
                  <strong className="text-[#123524] dark:text-[#EEF6F0]">
                    {authStatus?.databaseEngine === 'mongodb'
                      ? 'MongoDB Atlas (Mongoose)'
                      : 'Local Persistent SQLite Store (set MONGODB_URI in Secrets to connect MongoDB Atlas)'}
                  </strong>
                </p>
                <p>
                  SMTP Email Service:{' '}
                  <strong className="text-[#123524] dark:text-[#EEF6F0]">
                    {authStatus?.smtpConfigured ? 'Configured' : 'Not configured yet'}
                  </strong>
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="set-name" className="block text-xs font-semibold mb-1.5">Site Name</label>
                  <input
                    id="set-name"
                    required
                    value={siteSettings.siteName}
                    onChange={(e) => setSiteSettings({ ...siteSettings, siteName: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  />
                </div>
                <div>
                  <label htmlFor="set-email" className="block text-xs font-semibold mb-1.5">Contact Email</label>
                  <input
                    id="set-email"
                    type="email"
                    required
                    value={siteSettings.contactEmail}
                    onChange={(e) => setSiteSettings({ ...siteSettings, contactEmail: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="set-tagline" className="block text-xs font-semibold mb-1.5">Tagline</label>
                <input
                  id="set-tagline"
                  required
                  value={siteSettings.tagline}
                  onChange={(e) => setSiteSettings({ ...siteSettings, tagline: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="set-phone" className="block text-xs font-semibold mb-1.5">Contact Phone</label>
                  <input
                    id="set-phone"
                    value={siteSettings.contactPhone}
                    onChange={(e) => setSiteSettings({ ...siteSettings, contactPhone: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  />
                </div>
                <div>
                  <label htmlFor="set-hour" className="block text-xs font-semibold mb-1.5">Daily Reminder Hour (IST, 0–23)</label>
                  <input
                    id="set-hour"
                    type="number"
                    min={0}
                    max={23}
                    value={siteSettings.reminderCronHourIST}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, reminderCronHourIST: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="set-address" className="block text-xs font-semibold mb-1.5">Support Address</label>
                <input
                  id="set-address"
                  value={siteSettings.supportAddress}
                  onChange={(e) => setSiteSettings({ ...siteSettings, supportAddress: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                />
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={siteSettings.enableAutoReminders}
                  onChange={(e) => setSiteSettings({ ...siteSettings, enableAutoReminders: e.target.checked })}
                  className="accent-[#2E8B57]"
                />
                <span>Enable automatic daily Node-Cron expiry reminders (Asia/Kolkata)</span>
              </label>

              <button
                type="submit"
                className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22]"
              >
                Save Website Settings
              </button>
            </form>
          )}
        </>
      )}

      {/* Customer Details Drawer/Modal */}
      {selectedCustomerDetail && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1A13]/60 backdrop-blur-sm"
          onClick={() => setSelectedCustomerDetail(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-[#FFFDF5] dark:bg-[#11261C] border border-[#123524]/15 dark:border-white/15 p-6 max-h-[85vh] overflow-y-auto shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold">{selectedCustomerDetail.customer.fullName}</h2>
                <p className="text-xs text-[#5B7566] dark:text-[#9CB7A7]">
                  {selectedCustomerDetail.customer.email} · {selectedCustomerDetail.customer.mobile}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close customer details"
                onClick={() => setSelectedCustomerDetail(null)}
                className="p-1.5 rounded-lg hover:bg-[#123524]/10 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <h3 className="text-sm font-semibold mb-2">Personal Inventory ({selectedCustomerDetail.inventory.length})</h3>
              {selectedCustomerDetail.inventory.length === 0 ? (
                <p className="text-xs text-[#5B7566]">No personal food items added yet.</p>
              ) : (
                <div className="divide-y divide-[#123524]/8 dark:divide-white/8 border border-[#123524]/10 dark:border-white/10 rounded-xl">
                  {selectedCustomerDetail.inventory.map((i: any) => (
                    <div key={i._id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                      <span>{i.productName} ({i.quantity} {i.unit})</span>
                      <CountdownBadge status={i.expiryStatus} label={i.countdownLabel} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold mb-2">Email Notification Logs ({selectedCustomerDetail.emailLogs.length})</h3>
              {selectedCustomerDetail.emailLogs.length === 0 ? (
                <p className="text-xs text-[#5B7566]">No notification emails logged.</p>
              ) : (
                <div className="divide-y divide-[#123524]/8 dark:divide-white/8 border border-[#123524]/10 dark:border-white/10 rounded-xl">
                  {selectedCustomerDetail.emailLogs.map((l: any) => (
                    <div key={l._id} className="px-4 py-2.5 text-xs flex justify-between gap-2">
                      <span className="truncate">{l.subject}</span>
                      <span className="font-semibold shrink-0">{l.deliveryStatus}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ProductDetailModal product={detailProduct} onClose={() => setDetailProduct(null)} />
    </DashboardLayout>
  );
}
