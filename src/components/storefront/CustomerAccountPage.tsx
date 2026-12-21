import React, { useState, useEffect, useMemo } from 'react';
import {
  User,
  Package,
  MapPin,
  Ruler,
  Heart,
  LogOut,
  Plus,
  Trash2,
  CheckCircle2,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { StorefrontChrome, useStorefrontData } from './StorefrontChrome';
import { MissaraProductCard } from './MissaraProductCard';
import { getCustomerToken, navigateTo, setCustomerToken } from './storefrontUtils';

interface SavedAddress {
  id: number;
  label: string;
  full_name: string;
  phone: string;
  address_line: string;
  city: string;
  state?: string;
  pincode?: string;
  country: string;
  is_default: number;
}

interface CustomerProfile {
  id: number;
  name: string;
  phone: string;
  email?: string;
  city?: string;
  country?: string;
  measurements_json?: string;
  total_spent?: number;
  visit_count?: number;
  loyalty_points?: number;
}

export const CustomerAccountPage: React.FC = () => {
  const sf = useStorefrontData();

  const [token, setToken] = useState<string | null>(() => getCustomerToken());
  const [loginPhone, setLoginPhone] = useState('');
  const [loginName, setLoginName] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginCity, setLoginCity] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<'orders' | 'addresses' | 'measurements' | 'wishlist'>('orders');
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loadingAccount, setLoadingAccount] = useState(false);

  // Measurements form
  const [profName, setProfName] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profCity, setProfCity] = useState('');
  const [profCountry, setProfCountry] = useState('India');
  const [bust, setBust] = useState('');
  const [waist, setWaist] = useState('');
  const [hip, setHip] = useState('');
  const [height, setHeight] = useState('');
  const [sleeve, setSleeve] = useState('');
  const [fitNotes, setFitNotes] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Add address form
  const [addrOpen, setAddrOpen] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPin, setAddrPin] = useState('');
  const [addrCountry, setAddrCountry] = useState('India');
  const [savingAddr, setSavingAddr] = useState(false);

  const fetchAccount = async (tok: string) => {
    setLoadingAccount(true);
    try {
      const res = await fetch('/api/customer/me', {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (res.status === 401 || res.status === 403) {
        setCustomerToken(null);
        setToken(null);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        const c = data.customer as CustomerProfile;
        setCustomer(c);
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setAddresses(Array.isArray(data.addresses) ? data.addresses : []);

        setProfName(c.name || '');
        setProfEmail(c.email || '');
        setProfCity(c.city || '');
        setProfCountry(c.country || 'India');
        setAddrName(c.name || '');
        setAddrPhone(c.phone || '');

        if (c.measurements_json) {
          try {
            const m = JSON.parse(c.measurements_json);
            setBust(m.bust || '');
            setWaist(m.waist || '');
            setHip(m.hip || '');
            setHeight(m.height || '');
            setSleeve(m.sleeve || '');
            setFitNotes(m.notes || '');
          } catch {
            setFitNotes(c.measurements_json);
          }
        }
      }
    } catch {
      sf.showToast('Unable to load account details.');
    } finally {
      setLoadingAccount(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchAccount(token);
    }
  }, [token]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginPhone.trim()) {
      sf.showToast('Please enter your mobile / WhatsApp number.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch('/api/customer/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: loginPhone.trim(),
          name: loginName.trim() || undefined,
          email: loginEmail.trim() || undefined,
          city: loginCity.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.token) {
        setCustomerToken(data.token);
        setToken(data.token);
        // Sync any items wishlisted before signing in
        for (const pid of sf.wishlistIds) {
          await fetch('/api/customer/wishlist/toggle', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${data.token}`,
            },
            body: JSON.stringify({ product_id: pid }),
          }).catch(() => {});
        }
        sf.showToast(
          data.welcomeEmailSent
            ? 'Welcome to the Aavni Family! Check your inbox for your welcome email ✨'
            : `Welcome back, ${data.customer?.name || 'Patron'}!`
        );
        sf.refreshStorefront();
      } else {
        sf.showToast(data.error || 'Could not sign in.');
      }
    } catch {
      sf.showToast('Network error signing in.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    setCustomerToken(null);
    setToken(null);
    setCustomer(null);
    setOrders([]);
    setAddresses([]);
    sf.showToast('Signed out of your Aavni account.');
    sf.refreshStorefront();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    try {
      const measurements_json = JSON.stringify({ bust, waist, hip, height, sleeve, notes: fitNotes });
      const res = await fetch('/api/customer/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: profName.trim(),
          email: profEmail.trim(),
          city: profCity.trim(),
          country: profCountry.trim(),
          measurements_json,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCustomer(data.customer);
        sf.showToast('Saved profile & custom tailoring measurements!');
      } else {
        sf.showToast(data.error || 'Failed to update profile.');
      }
    } catch {
      sf.showToast('Error saving measurements.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingAddr(true);
    try {
      const res = await fetch('/api/customer/addresses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          label: addrLabel,
          full_name: addrName,
          phone: addrPhone,
          address_line: addrLine,
          city: addrCity,
          state: addrState,
          pincode: addrPin,
          country: addrCountry,
          is_default: addresses.length === 0,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAddresses(data.addresses || []);
        setAddrOpen(false);
        setAddrLine('');
        setAddrPin('');
        sf.showToast('Delivery address saved.');
      } else {
        sf.showToast(data.error || 'Could not save address.');
      }
    } catch {
      sf.showToast('Error saving address.');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = async (id: number) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/customer/addresses/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setAddresses((prev) => prev.filter((a) => a.id !== id));
        sf.showToast('Address removed.');
      }
    } catch {
      // ignore
    }
  };

  const wishlistedProducts = useMemo(
    () => sf.products.filter((p) => sf.wishlistIds.includes(p.id)),
    [sf.products, sf.wishlistIds]
  );

  return (
    <StorefrontChrome sf={sf}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {!token ? (
          <div className="max-w-md mx-auto bg-white border border-[#EFE4E8] rounded-3xl p-7 sm:p-9 shadow-xl">
            <div className="text-center mb-6">
              <div className="w-12 h-12 rounded-full bg-[#FFF5F7] text-[#D14175] flex items-center justify-center mx-auto mb-3">
                <User className="w-6 h-6" />
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#D14175]">
                Aavni Patron Portal
              </p>
              <h1
                className="text-2xl sm:text-3xl font-semibold text-[#2D2D2D] mt-1"
                style={{ fontFamily: 'var(--font-editorial)' }}
              >
                Create ID / Sign In
              </h1>
              <p className="text-xs text-gray-500 mt-2">
                Join the Aavni Family to save your Wishlist, get a welcome gift email, track live orders, and store
                custom tailoring measurements.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#2D2D2D] block mb-1">
                  Mobile / WhatsApp Number *
                </label>
                <input
                  type="tel"
                  required
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value)}
                  placeholder="e.g. 9876543210 or +44 7700..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E6D9DE] text-sm focus:outline-none focus:border-[#D14175]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#2D2D2D] block mb-1">
                  Full Name (optional for returning patrons)
                </label>
                <input
                  type="text"
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder="Ananya Sharma"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E6D9DE] text-sm focus:outline-none focus:border-[#D14175]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#2D2D2D] block mb-1">
                  Email Address (for Welcome Mail, Order Updates &amp; Offers)
                </label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E6D9DE] text-sm focus:outline-none focus:border-[#D14175]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#2D2D2D] block mb-1">City (optional)</label>
                <input
                  type="text"
                  value={loginCity}
                  onChange={(e) => setLoginCity(e.target.value)}
                  placeholder="e.g. Jabalpur, Mumbai, London"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E6D9DE] text-sm focus:outline-none focus:border-[#D14175]"
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 rounded-full bg-[#D14175] hover:bg-[#B83263] text-white text-xs font-semibold uppercase tracking-[0.2em] shadow-md transition-colors disabled:opacity-60"
              >
                {authBusy ? 'Signing In...' : 'Continue to My Account'}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Account Header Banner */}
            <div className="bg-[#FFF5F7] border border-[#F2DCE4] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#D14175]">
                  <Sparkles className="w-3.5 h-3.5" /> Verified Aavni Patron
                </p>
                <h1
                  className="text-2xl sm:text-3xl font-semibold text-[#2D2D2D] mt-1"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  Namaste, {customer?.name || 'Patron'}
                </h1>
                <p className="text-xs sm:text-sm text-gray-600 mt-1">
                  {customer?.phone}
                  {customer?.city ? ` • ${customer.city}` : ''}
                  {customer?.country ? `, ${customer.country}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateTo('/shop')}
                  className="px-4 py-2 rounded-full bg-[#2D2D2D] text-white text-xs font-semibold uppercase tracking-wider"
                >
                  Continue Shopping
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E6D9DE] text-xs font-semibold text-gray-700 hover:text-rose-600"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-[#EFE4E8] pb-3">
              {[
                { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
                { id: 'addresses', label: `Addresses (${addresses.length})`, icon: MapPin },
                { id: 'measurements', label: 'Saved Measurements & Profile', icon: Ruler },
                { id: 'wishlist', label: `Wishlist (${wishlistedProducts.length})`, icon: Heart },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as any)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                    activeTab === t.id
                      ? 'bg-[#D14175] text-white'
                      : 'bg-[#FCF9F6] text-[#2D2D2D] border border-[#EFE4E8] hover:border-[#D14175]'
                  }`}
                >
                  <t.icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              ))}
            </div>

            {loadingAccount ? (
              <div className="py-12 text-center text-sm text-gray-500">Loading your couture profile...</div>
            ) : (
              <>
                {/* Tab 1: Orders */}
                {activeTab === 'orders' && (
                  <div className="space-y-4">
                    {orders.length === 0 ? (
                      <div className="bg-[#FCF9F6] border border-[#EFE4E8] rounded-2xl p-10 text-center">
                        <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                        <p className="text-base font-medium text-[#2D2D2D]">No online orders placed yet</p>
                        <button
                          type="button"
                          onClick={() => navigateTo('/shop')}
                          className="mt-4 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#D14175] text-white text-xs font-semibold uppercase tracking-wider"
                        >
                          Browse Collection <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      orders.map((ord) => (
                        <div key={ord.id} className="bg-white border border-[#EFE4E8] rounded-2xl p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5EDF0] pb-3">
                            <div>
                              <span className="text-sm font-bold text-[#2D2D2D]">{ord.order_number}</span>
                              <span className="text-xs text-gray-400 ml-3">
                                {ord.created_at ? new Date(ord.created_at).toLocaleDateString() : ''}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="px-2.5 py-1 rounded-full bg-[#FFF5F7] text-[#D14175] text-[11px] font-semibold">
                                {ord.order_status || 'CONFIRMED'}
                              </span>
                              <button
                                type="button"
                                onClick={() => navigateTo(`/track-order?order=${encodeURIComponent(ord.order_number)}`)}
                                className="text-xs font-semibold text-[#2D2D2D] hover:text-[#D14175] underline"
                              >
                                Track
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1.5 text-xs text-gray-600">
                            {(ord.items || []).map((it: any) => (
                              <div key={it.id} className="flex justify-between">
                                <span>
                                  {it.product_name} (Size: {it.size}) × {it.quantity}
                                </span>
                                <span className="font-semibold text-[#2D2D2D]">
                                  {sf.formatPrice(Number(it.line_total_inr ?? it.line_total) || Number(it.unit_price_inr ?? it.unit_price ?? 0) * (Number(it.quantity) || 1))}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="pt-2 border-t border-[#F5EDF0] flex justify-between text-xs sm:text-sm font-semibold">
                            <span>Payment: {ord.payment_method} ({ord.payment_status})</span>
                            <span className="text-[#D14175]">{sf.formatPrice(Number(ord.grand_total_inr) || 0)}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Tab 2: Saved India & International Addresses */}
                {activeTab === 'addresses' && (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-semibold text-[#2D2D2D]">Saved Delivery Addresses</h2>
                      <button
                        type="button"
                        onClick={() => setAddrOpen((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D14175] text-white text-xs font-semibold"
                      >
                        <Plus className="w-4 h-4" /> Add Address
                      </button>
                    </div>

                    {addrOpen && (
                      <form
                        onSubmit={handleAddAddress}
                        className="bg-[#FCF9F6] border border-[#EFE4E8] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3"
                      >
                        <input
                          type="text"
                          value={addrLabel}
                          onChange={(e) => setAddrLabel(e.target.value)}
                          placeholder="Label (Home, Bridal Studio, UK Home)"
                          className="px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                        />
                        <input
                          type="text"
                          required
                          value={addrName}
                          onChange={(e) => setAddrName(e.target.value)}
                          placeholder="Recipient Full Name *"
                          className="px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                        />
                        <input
                          type="text"
                          required
                          value={addrPhone}
                          onChange={(e) => setAddrPhone(e.target.value)}
                          placeholder="Contact Phone *"
                          className="px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                        />
                        <select
                          value={addrCountry}
                          onChange={(e) => setAddrCountry(e.target.value)}
                          className="px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                        >
                          {['India', 'United States', 'United Kingdom', 'UAE', 'Canada', 'Australia', 'Singapore'].map(
                            (c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            )
                          )}
                        </select>
                        <input
                          type="text"
                          required
                          value={addrLine}
                          onChange={(e) => setAddrLine(e.target.value)}
                          placeholder="Street Address / Apartment *"
                          className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                        />
                        <input
                          type="text"
                          required
                          value={addrCity}
                          onChange={(e) => setAddrCity(e.target.value)}
                          placeholder="City *"
                          className="px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={addrState}
                            onChange={(e) => setAddrState(e.target.value)}
                            placeholder="State / County"
                            className="px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                          />
                          <input
                            type="text"
                            value={addrPin}
                            onChange={(e) => setAddrPin(e.target.value)}
                            placeholder="Pincode / ZIP"
                            className="px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] bg-white text-sm"
                          />
                        </div>
                        <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setAddrOpen(false)}
                            className="px-4 py-2 rounded-full border border-gray-300 text-xs font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={savingAddr}
                            className="px-5 py-2 rounded-full bg-[#2D2D2D] text-white text-xs font-semibold"
                          >
                            {savingAddr ? 'Saving...' : 'Save Address'}
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {addresses.map((a) => (
                        <div key={a.id} className="bg-white border border-[#EFE4E8] rounded-2xl p-4 flex justify-between gap-3">
                          <div className="text-xs space-y-1">
                            <span className="inline-block px-2 py-0.5 rounded-full bg-[#FFF5F7] text-[#D14175] font-semibold text-[10px] uppercase">
                              {a.label} {a.is_default ? '• Default' : ''}
                            </span>
                            <p className="text-sm font-semibold text-[#2D2D2D] pt-1">{a.full_name}</p>
                            <p className="text-gray-600">{a.address_line}</p>
                            <p className="text-gray-600">
                              {a.city}
                              {a.state ? `, ${a.state}` : ''} {a.pincode ? `- ${a.pincode}` : ''}
                            </p>
                            <p className="font-medium text-[#2D2D2D]">{a.country} • {a.phone}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteAddress(a.id)}
                            className="p-2 text-gray-400 hover:text-rose-600 self-start"
                            title="Delete address"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tab 3: Profile & Custom Tailoring Measurements */}
                {activeTab === 'measurements' && (
                  <form
                    onSubmit={handleSaveProfile}
                    className="bg-white border border-[#EFE4E8] rounded-2xl p-6 space-y-6"
                  >
                    <div>
                      <h2 className="text-lg font-semibold text-[#2D2D2D]">Profile &amp; Custom Couture Fit</h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Saved measurements sync directly with our tailoring team for faster custom fitting.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-gray-600 block mb-1">Full Name</label>
                        <input
                          type="text"
                          value={profName}
                          onChange={(e) => setProfName(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-600 block mb-1">Email</label>
                        <input
                          type="email"
                          value={profEmail}
                          onChange={(e) => setProfEmail(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-600 block mb-1">City</label>
                        <input
                          type="text"
                          value={profCity}
                          onChange={(e) => setProfCity(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-600 block mb-1">Country</label>
                        <input
                          type="text"
                          value={profCountry}
                          onChange={(e) => setProfCountry(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6D9DE] text-sm"
                        />
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#F3EAEF]">
                      <h3 className="text-xs font-semibold uppercase tracking-widest text-[#D14175] mb-3">
                        Body Measurements (Inches)
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <div>
                          <label className="text-[11px] text-gray-500 block mb-1">Bust (in)</label>
                          <input
                            type="text"
                            value={bust}
                            onChange={(e) => setBust(e.target.value)}
                            placeholder="e.g. 36"
                            className="w-full px-3 py-2 rounded-xl border border-[#E6D9DE] text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-gray-500 block mb-1">Waist (in)</label>
                          <input
                            type="text"
                            value={waist}
                            onChange={(e) => setWaist(e.target.value)}
                            placeholder="e.g. 30"
                            className="w-full px-3 py-2 rounded-xl border border-[#E6D9DE] text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-gray-500 block mb-1">Hip (in)</label>
                          <input
                            type="text"
                            value={hip}
                            onChange={(e) => setHip(e.target.value)}
                            placeholder="e.g. 39"
                            className="w-full px-3 py-2 rounded-xl border border-[#E6D9DE] text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-gray-500 block mb-1">Lehenga Length</label>
                          <input
                            type="text"
                            value={height}
                            onChange={(e) => setHeight(e.target.value)}
                            placeholder="e.g. 42 in"
                            className="w-full px-3 py-2 rounded-xl border border-[#E6D9DE] text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-gray-500 block mb-1">Sleeve Pref</label>
                          <input
                            type="text"
                            value={sleeve}
                            onChange={(e) => setSleeve(e.target.value)}
                            placeholder="e.g. Elbow 11 in"
                            className="w-full px-3 py-2 rounded-xl border border-[#E6D9DE] text-sm"
                          />
                        </div>
                      </div>

                      <div className="mt-3">
                        <label className="text-[11px] text-gray-500 block mb-1">Tailoring Notes (Padding, Neck Depth, Heel Height)</label>
                        <textarea
                          rows={2}
                          value={fitNotes}
                          onChange={(e) => setFitNotes(e.target.value)}
                          placeholder="e.g. 2-inch heels, prefer padded blouse with hook back..."
                          className="w-full px-3 py-2 rounded-xl border border-[#E6D9DE] text-sm"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#D14175] text-white text-xs font-semibold uppercase tracking-widest disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {savingProfile ? 'Saving...' : 'Save Measurements & Profile'}
                    </button>
                  </form>
                )}

                {/* Tab 4: Synced Wishlist */}
                {activeTab === 'wishlist' && (
                  <div>
                    {wishlistedProducts.length === 0 ? (
                      <div className="bg-[#FCF9F6] border border-[#EFE4E8] rounded-2xl p-10 text-center">
                        <Heart className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                        <p className="text-sm font-medium text-[#2D2D2D]">No saved items in your wishlist yet.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                        {wishlistedProducts.map((product) => (
                          <MissaraProductCard
                            key={product.id}
                            product={product}
                            currency={sf.currency}
                            config={sf.config}
                            isWishlisted={true}
                            onToggleWishlist={sf.toggleWishlist}
                            onQuickAdd={(p, sz) => sf.addToBag(p, sz, 1, true)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </StorefrontChrome>
  );
};

export default CustomerAccountPage;
