import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Layers,
  Leaf,
  MailCheck,
  Search,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { FloatingProduce } from '../components/FloatingProduce';
import { ProductCard } from '../components/ProductCard';
import { ProductDetailModal } from '../components/ProductDetailModal';
import { EmptyState } from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { FoodCategory, FoodProduct, SiteSettings } from '../types';
import { HERO_IMAGE, SUSTAINABILITY_IMAGE } from '../utils/constants';

interface PublicOverviewStats {
  activeCatalogProducts: number;
  registeredHouseholds: number;
  itemsTracked: number;
  itemsConsumedBeforeExpiry: number;
  estimatedKgSaved: number;
  estimatedCo2AvoidedKg: number;
  remindersGenerated: number;
  expiredItems: number;
}

const HOW_IT_WORKS_STEPS = [
  {
    number: '01.',
    title: 'Register Your Account',
    description: 'Create your customer profile with secure email OTP verification and set your reminder schedule.',
    icon: ShieldCheck,
  },
  {
    number: '02.',
    title: 'Add or Explore Food Products',
    description: 'Pick directly from the live FreshGuard catalog or log groceries straight into your private kitchen inventory.',
    icon: ClipboardList,
  },
  {
    number: '03.',
    title: 'Monitor Food Expiry Dates',
    description: 'Track freshness status with clear countdowns, storage tips, and an interactive expiry calendar.',
    icon: CalendarClock,
  },
  {
    number: '04.',
    title: 'Receive Automatic Email Reminders',
    description: 'FreshGuard checks every day in Asia/Kolkata time and notifies you at 7 days, 3 days, 1 day, and expiry day.',
    icon: MailCheck,
  },
];

const FEATURE_CARDS = [
  {
    title: 'Smart Expiry Tracking',
    description: 'Real-time day countdowns across fresh, expiring soon, urgent, today, and expired states.',
    icon: CalendarClock,
    span: 'lg:col-span-2',
  },
  {
    title: 'Automatic Email Notifications',
    description: 'Scheduled daily alerts via SMTP with duplicate-prevention and honest delivery logging.',
    icon: BellRing,
    span: 'lg:col-span-1',
  },
  {
    title: 'Food Inventory Management',
    description: 'Separate admin catalog and private household inventories so personal records stay isolated.',
    icon: Layers,
    span: 'lg:col-span-1',
  },
  {
    title: 'Expiry Status Monitoring',
    description: 'Accessible semantic status indicators paired with explicit text labels for quick daily checks.',
    icon: CheckCircle2,
    span: 'lg:col-span-1',
  },
  {
    title: 'Food Waste Reduction',
    description: 'Mark products consumed before expiry to calculate real food savings from your own records.',
    icon: Leaf,
    span: 'lg:col-span-1',
  },
  {
    title: 'Personal Food Dashboard',
    description: 'Interactive expiry calendar, notification inbox, and waste reduction charts in one place.',
    icon: Sprout,
    span: 'lg:col-span-1',
  },
  {
    title: 'Admin Product Management',
    description: 'Publish food catalog entries, manage categories, review customer accounts, and audit reminders.',
    icon: ShieldCheck,
    span: 'lg:col-span-1',
  },
  {
    title: 'Expiry Analytics',
    description: 'Live monthly addition, category distribution, and email reminder reports with CSV & PDF export.',
    icon: BarChart3,
    span: 'lg:col-span-1',
  },
];

export function HomePage() {
  const { user, authStatus } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [products, setProducts] = useState<FoodProduct[]>([]);
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<FoodProduct | null>(null);

  const [stats, setStats] = useState<PublicOverviewStats | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);

  const [contact, setContact] = useState({ name: '', email: '', subject: '', message: '' });
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      try {
        const [overviewRes, catRes] = await Promise.all([
          apiRequest<{ stats: PublicOverviewStats; settings: SiteSettings }>('/api/public/overview'),
          apiRequest<{ categories: FoodCategory[] }>('/api/products/categories'),
        ]);
        if (!active) return;
        setStats(overviewRes.stats);
        setSiteSettings(overviewRes.settings);
        setCategories(catRes.categories);
      } catch {
        // Keep page functional if backend is booting
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadProducts() {
      setLoadingProducts(true);
      try {
        const params = new URLSearchParams();
        if (selectedCategory !== 'All') params.set('category', selectedCategory);
        if (searchTerm.trim()) params.set('search', searchTerm.trim());
        const res = await apiRequest<{ products: FoodProduct[] }>(`/api/products?${params.toString()}`);
        if (active) setProducts(res.products);
      } catch {
        if (active) setProducts([]);
      } finally {
        if (active) setLoadingProducts(false);
      }
    }
    loadProducts();
    return () => {
      active = false;
    };
  }, [selectedCategory, searchTerm]);

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setContactSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify(contact),
      });
      setContactSent(true);
      setContact({ name: '', email: '', subject: '', message: '' });
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setContactSubmitting(false);
    }
  }

  function handleAddToInventoryFromHome(product: FoodProduct) {
    if (!user) {
      showToast('Sign in to add products to your personal inventory.', 'info');
      navigate('/login');
      return;
    }
    if (user.role === 'admin') {
      navigate('/admin');
      return;
    }
    navigate('/dashboard', { state: { addProductId: product._id } });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFDF5] dark:bg-[#0B1A13] text-[#123524] dark:text-[#EEF6F0]">
      <Navbar />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#123524]/8 dark:border-white/8 bg-gradient-to-br from-[#F3FAF0] via-[#FFFDF5] to-[#FFF6DD]/60 dark:from-[#0E241A] dark:via-[#0B1A13] dark:to-[#13291E]">
        <FloatingProduce variant="hero" />

        <div className="relative max-w-[1200px] mx-auto px-5 md:px-8 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <p className="text-sm font-semibold text-[#2E8B57] dark:text-[#98FB98]">
              Smart Food Expiry Reminder System
            </p>
            <h1 className="mt-3 font-display font-bold tracking-tight text-[#123524] dark:text-[#FFFDF5] text-[clamp(2.25rem,4.2vw,3.65rem)] leading-[1.08]">
              Save Food, Save Money, Save Our Planet!
            </h1>
            <p className="mt-5 text-base md:text-lg leading-relaxed text-[#2F4F3E] dark:text-[#C8DDD0] max-w-[54ch]">
              Never forget your food expiry dates again. Track your groceries, receive smart reminders, and reduce food wastage with FreshGuard.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3.5">
              <Link
                to={user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/register'}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Start Managing Food</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold rounded-lg border border-[#123524]/20 dark:border-white/20 text-[#123524] dark:text-[#EEF6F0] hover:bg-[#123524]/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                Explore Features
              </a>
            </div>

            {authStatus?.adminSetupAvailable && (
              <div className="mt-6 text-xs text-[#3D5C4B] dark:text-[#B5CEC0]">
                First-time setup:{' '}
                <Link
                  to="/admin-setup"
                  className="font-semibold text-[#2E8B57] dark:text-[#98FB98] underline underline-offset-2"
                >
                  Claim the initial administrator account
                </Link>
              </div>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
            className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#123524]/12 dark:border-white/12 shadow-xl min-h-[280px] lg:min-h-[420px]"
          >
            <img
              src={HERO_IMAGE}
              alt="Fresh organic produce, glass food storage jars, tomatoes, oranges, and carrots on a sunlit kitchen counter"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </motion.div>
        </div>

        {/* Full-width live stats strip below hero split */}
        <div className="relative border-t border-[#123524]/8 dark:border-white/8 bg-white/60 dark:bg-[#0D2017]/60">
          <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-6 grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#123524] dark:text-[#FFFDF5]">
                {stats ? stats.activeCatalogProducts : '0'}
              </div>
              <div className="text-xs text-[#4C6B59] dark:text-[#9CB7A7] mt-0.5">
                Active Catalog Products
              </div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#123524] dark:text-[#FFFDF5]">
                {stats ? stats.registeredHouseholds : '0'}
              </div>
              <div className="text-xs text-[#4C6B59] dark:text-[#9CB7A7] mt-0.5">
                Registered Households
              </div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#123524] dark:text-[#FFFDF5]">
                {stats ? stats.itemsTracked : '0'}
              </div>
              <div className="text-xs text-[#4C6B59] dark:text-[#9CB7A7] mt-0.5">
                Food Items Tracked
              </div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#123524] dark:text-[#FFFDF5]">
                {stats ? stats.remindersGenerated : '0'}
              </div>
              <div className="text-xs text-[#4C6B59] dark:text-[#9CB7A7] mt-0.5">
                Reminders Logged
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT / HOW IT WORKS */}
      <section id="how-it-works" className="py-20 md:py-24 max-w-[1200px] mx-auto px-5 md:px-8 w-full">
        <div id="about" className="max-w-2xl">
          <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#123524] dark:text-[#EEF6F0]">
            How FreshGuard Keeps Every Shelf Fresh
          </h2>
          <p className="mt-3 text-base text-[#3D5C4B] dark:text-[#B5CEC0] leading-relaxed">
            Built for everyday kitchens and catalog administrators, FreshGuard connects live food records with scheduled email alerts in four clear steps.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {HOW_IT_WORKS_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="p-6 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white/85 dark:bg-[#11261C] flex flex-col"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono text-sm font-semibold text-[#2E8B57] dark:text-[#98FB98] tabular-nums">
                    {step.number}
                  </span>
                  <Icon className="h-5 w-5 text-[#2E8B57] dark:text-[#98FB98]" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#123524] dark:text-[#EEF6F0]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-[#3D5C4B] dark:text-[#B5CEC0] leading-relaxed">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* DYNAMIC FOOD PRODUCTS CATALOG */}
      <section
        id="products"
        className="py-20 md:py-24 border-y border-[#123524]/8 dark:border-white/8 bg-[#F4F8F2]/75 dark:bg-[#0D1E16]"
      >
        <div className="max-w-[1200px] mx-auto px-5 md:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#123524] dark:text-[#EEF6F0]">
                Food Products Catalog
              </h2>
              <p className="mt-3 text-base text-[#3D5C4B] dark:text-[#B5CEC0]">
                Every product shown here is loaded live from the FreshGuard database and published directly by the administrator.
              </p>
            </div>

            <div className="relative w-full md:w-72 shrink-0">
              <Search className="h-4 w-4 text-[#5B7566] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="home-product-search" className="sr-only">
                Search food products
              </label>
              <input
                id="home-product-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search products or brands..."
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-white dark:bg-[#11261C] text-[#123524] dark:text-[#EEF6F0]"
              />
            </div>
          </div>

          {/* Interactive category filter buttons */}
          <div className="mt-7 flex items-center gap-2 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === 'All'
                  ? 'bg-[#123524] text-white dark:bg-[#2E8B57]'
                  : 'bg-white dark:bg-[#11261C] border border-[#123524]/12 dark:border-white/12 text-[#2F4F3E] dark:text-[#C8DDD0] hover:border-[#2E8B57]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setSelectedCategory(cat.name)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.name
                    ? 'bg-[#123524] text-white dark:bg-[#2E8B57]'
                    : 'bg-white dark:bg-[#11261C] border border-[#123524]/12 dark:border-white/12 text-[#2F4F3E] dark:text-[#C8DDD0] hover:border-[#2E8B57]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="mt-8">
            {loadingProducts ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="h-[340px] rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white/60 dark:bg-[#11261C]/60 animate-pulse"
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <EmptyState
                title={
                  searchTerm || selectedCategory !== 'All'
                    ? 'No matching products found'
                    : 'Catalog is ready for its first products'
                }
                description={
                  searchTerm || selectedCategory !== 'All'
                    ? 'Try clearing your search or selecting another food category.'
                    : 'FreshGuard displays only real database products published by an administrator. Sign in to the Admin Dashboard to add the first item.'
                }
                actionLabel={
                  user?.role === 'admin'
                    ? 'Open Admin Dashboard'
                    : authStatus?.adminSetupAvailable
                    ? 'Set Up Admin Account'
                    : 'Clear Filters'
                }
                onAction={() => {
                  if (user?.role === 'admin') navigate('/admin');
                  else if (authStatus?.adminSetupAvailable) navigate('/admin-setup');
                  else {
                    setSelectedCategory('All');
                    setSearchTerm('');
                  }
                }}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((product) => (
                  <ProductCard
                    key={product._id}
                    product={product}
                    onViewDetails={setSelectedProduct}
                    primaryActionLabel="Add to My Inventory"
                    onPrimaryAction={handleAddToInventoryFromHome}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* FEATURES BENTO SECTION */}
      <section id="features" className="py-20 md:py-24 max-w-[1200px] mx-auto px-5 md:px-8 w-full">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#123524] dark:text-[#EEF6F0]">
            Built for Freshness, Accountability, and Zero Waste
          </h2>
          <p className="mt-3 text-base text-[#3D5C4B] dark:text-[#B5CEC0]">
            Separate workspaces for administrators and households keep catalog publishing and personal inventory reminders cleanly organized.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURE_CARDS.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className={`${feat.span} p-6 rounded-2xl border border-[#123524]/10 dark:border-white/10 bg-white/85 dark:bg-[#11261C] flex flex-col justify-between`}
              >
                <Icon className="h-5 w-5 text-[#2E8B57] dark:text-[#98FB98]" />
                <div className="mt-4">
                  <h3 className="font-display text-lg font-semibold text-[#123524] dark:text-[#EEF6F0]">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#3D5C4B] dark:text-[#B5CEC0]">
                    {feat.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SUSTAINABILITY IMPACT SECTION */}
      <section className="py-20 md:py-24 bg-[#123524] text-[#FFFDF5]">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight">
              Every Meal Matters – Let’s Reduce Food Waste Together!
            </h2>
            <p className="mt-4 text-base text-[#D3E7DA] leading-relaxed">
              The figures below are calculated strictly from live FreshGuard household records. When items are marked consumed before their expiry date, FreshGuard tracks estimated food saved (0.4 kg per item) and avoided emissions (1.0 kg CO2e per item).
            </p>

            <div className="mt-8 grid grid-cols-2 gap-6 pt-6 border-t border-white/15">
              <div>
                <div className="font-display text-3xl font-bold tabular-nums text-[#98FB98]">
                  {stats ? stats.itemsConsumedBeforeExpiry : 0}
                </div>
                <div className="text-xs text-[#C8DDD0] mt-1">Items Consumed Before Expiry</div>
              </div>
              <div>
                <div className="font-display text-3xl font-bold tabular-nums text-[#FFD166]">
                  {stats ? `${stats.estimatedKgSaved} kg` : '0 kg'}
                </div>
                <div className="text-xs text-[#C8DDD0] mt-1">Estimated Food Saved</div>
              </div>
              <div>
                <div className="font-display text-3xl font-bold tabular-nums text-[#FFFDF5]">
                  {stats ? `${stats.estimatedCo2AvoidedKg} kg` : '0 kg'}
                </div>
                <div className="text-xs text-[#C8DDD0] mt-1">Estimated CO2e Avoided</div>
              </div>
              <div>
                <div className="font-display text-3xl font-bold tabular-nums text-[#FFA94D]">
                  {stats ? stats.expiredItems : 0}
                </div>
                <div className="text-xs text-[#C8DDD0] mt-1">Currently Expired Items</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-white/15 min-h-[280px]">
            <img
              src={SUSTAINABILITY_IMAGE}
              alt="Neatly organized sustainable home pantry with airtight glass storage jars and fresh herbs"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* CONTACT SECTION */}
      <section id="contact" className="py-20 md:py-24 max-w-[1200px] mx-auto px-5 md:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#123524] dark:text-[#EEF6F0]">
              Contact Us
            </h2>
            <p className="mt-3 text-base text-[#3D5C4B] dark:text-[#B5CEC0] leading-relaxed">
              Questions about onboarding your household, setting up SMTP reminders, or managing catalog categories? Send a message directly to the FreshGuard administrator.
            </p>
            <div id="privacy" className="mt-8 pt-6 border-t border-[#123524]/10 dark:border-white/10 space-y-3 text-sm text-[#3D5C4B] dark:text-[#B5CEC0]">
              <p>
                <strong className="text-[#123524] dark:text-[#EEF6F0]">Privacy Policy:</strong>{' '}
                Customer inventories and email notification logs are strictly isolated per account. Your data is never shared with another customer.
              </p>
              <p id="terms">
                <strong className="text-[#123524] dark:text-[#EEF6F0]">Terms:</strong>{' '}
                Expiry reminders are automated aids. Always inspect fresh produce before consuming.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="lg:col-span-7 p-6 sm:p-8 rounded-2xl border border-[#123524]/12 dark:border-white/12 bg-white/90 dark:bg-[#11261C] space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-semibold mb-1.5">
                  Full Name
                </label>
                <input
                  id="contact-name"
                  required
                  value={contact.name}
                  onChange={(e) => setContact({ ...contact, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  placeholder="Your name"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-xs font-semibold mb-1.5">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                  placeholder="you@example.com"
                />
              </div>
            </div>
            <div>
              <label htmlFor="contact-subject" className="block text-xs font-semibold mb-1.5">
                Subject
              </label>
              <input
                id="contact-subject"
                required
                value={contact.subject}
                onChange={(e) => setContact({ ...contact, subject: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent"
                placeholder="How can we help?"
              />
            </div>
            <div>
              <label htmlFor="contact-message" className="block text-xs font-semibold mb-1.5">
                Message
              </label>
              <textarea
                id="contact-message"
                required
                rows={4}
                minLength={10}
                value={contact.message}
                onChange={(e) => setContact({ ...contact, message: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#123524]/15 dark:border-white/15 bg-transparent resize-y"
                placeholder="Write your inquiry..."
              />
            </div>
            <div className="flex items-center justify-between gap-4 pt-2">
              {contactSent ? (
                <span className="text-xs font-semibold text-[#2E8B57] dark:text-[#98FB98]">
                  Message saved for the FreshGuard team.
                </span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={contactSubmitting}
                className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-[#2E8B57] text-white hover:bg-[#228B22] disabled:opacity-60 transition-colors"
              >
                {contactSubmitting ? 'Sending...' : 'Send Message'}
              </button>
            </div>
          </form>
        </div>
      </section>

      <Footer settings={siteSettings} />

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToInventory={handleAddToInventoryFromHome}
      />
    </div>
  );
}
