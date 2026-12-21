import React, { useState, useEffect } from 'react';
import { Customer, Coupon } from '../../types';
import { api } from '../../lib/api';
import { formatINR } from '../../lib/currency';
import {
  Users,
  Search,
  MessageCircle,
  ShoppingCart,
  Tag,
  Calendar,
  MapPin,
  Phone,
  Scissors,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Clock,
  Globe,
  Receipt,
  Mail,
  Download,
  Copy,
  Heart
} from 'lucide-react';

interface CustomerCRMScreenProps {
  onOpenPosWithCustomer: (customer: Customer) => void;
}

const PRESET_TAGS = ['VIP Bridal', 'Partywear', 'NRI / International', 'Jabalpur Local', 'Repeat Buyer'];

export const CustomerCRMScreen: React.FC<CustomerCRMScreenProps> = ({ onOpenPosWithCustomer }) => {
  const [subTab, setSubTab] = useState<'CUSTOMERS' | 'WEBSITE_LEADS' | 'COUPONS'>('CUSTOMERS');
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('ALL');
  const [followupOnly, setFollowupOnly] = useState(false);
  const [onlyWebsiteSignedUp, setOnlyWebsiteSignedUp] = useState(true);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  // Selected 360 profile
  const [selectedProfile, setSelectedProfile] = useState<any>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Editable CRM fields inside profile drawer
  const [editTags, setEditTags] = useState('');
  const [editWeddingDate, setEditWeddingDate] = useState('');
  const [editMeasurements, setEditMeasurements] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Log interaction form
  const [intChannel, setIntChannel] = useState<'WHATSAPP' | 'VIDEO_CALL' | 'SHOWROOM' | 'CALL'>('WHATSAPP');
  const [intSummary, setIntSummary] = useState('');
  const [intFollowup, setIntFollowup] = useState('');
  const [loggingInt, setLoggingInt] = useState(false);

  // Add Customer modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCity, setNewCity] = useState('Jabalpur');
  const [newCountry, setNewCountry] = useState('India');
  const [newTags, setNewTags] = useState('');

  // Coupons state
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'FLAT' | 'PERCENT'>('FLAT');
  const [couponValue, setCouponValue] = useState('500');
  const [couponMinOrder, setCouponMinOrder] = useState('5000');
  const [couponExpiry, setCouponExpiry] = useState('');

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (tagFilter !== 'ALL') qs.set('tag', tagFilter);
      if (followupOnly) qs.set('followup_due', 'true');
      const res = await api.get<{ customers: any[] }>(`/crm/customers?${qs.toString()}`);
      setCustomers(res.customers || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchCoupons = async () => {
    try {
      const res = await api.get<{ coupons: Coupon[] }>('/crm/coupons');
      setCoupons(res.coupons || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (subTab === 'CUSTOMERS' || subTab === 'WEBSITE_LEADS') {
      const timer = setTimeout(fetchCustomers, 200);
      return () => clearTimeout(timer);
    } else {
      fetchCoupons();
    }
  }, [subTab, search, tagFilter, followupOnly]);

  const openCustomer360 = async (id: number) => {
    setProfileLoading(true);
    try {
      const data = await api.get<any>(`/crm/customers/${id}`);
      setSelectedProfile(data);
      setEditTags(data.customer?.tags || '');
      setEditWeddingDate(data.customer?.wedding_date || '');
      setEditMeasurements(data.customer?.measurements_json || '');
      setEditNotes(data.customer?.notes || '');
    } catch (e) {
      console.error(e);
    } finally {
      setProfileLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!selectedProfile?.customer?.id) return;
    setSavingProfile(true);
    try {
      await api.put(`/crm/customers/${selectedProfile.customer.id}`, {
        tags: editTags,
        wedding_date: editWeddingDate,
        measurements_json: editMeasurements,
        notes: editNotes
      });
      await openCustomer360(selectedProfile.customer.id);
      fetchCustomers();
    } catch (err: any) {
      alert(err.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogInteraction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfile?.customer?.id || !intSummary.trim()) return;
    setLoggingInt(true);
    try {
      await api.post(`/crm/customers/${selectedProfile.customer.id}/interactions`, {
        channel: intChannel,
        summary: intSummary.trim(),
        next_followup_date: intFollowup || null
      });
      setIntSummary('');
      setIntFollowup('');
      await openCustomer360(selectedProfile.customer.id);
      fetchCustomers();
    } catch (err: any) {
      alert(err.message || 'Failed to log note');
    } finally {
      setLoggingInt(false);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/crm/customers', {
        name: newName,
        phone: newPhone,
        city: newCity,
        country: newCountry,
        tags: newTags
      });
      setShowAddModal(false);
      setNewName('');
      setNewPhone('');
      setNewTags('');
      fetchCustomers();
    } catch (err: any) {
      alert(err.message || 'Failed to create customer');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/crm/coupons', {
        code: couponCode,
        discount_type: couponType,
        discount_value: Number(couponValue),
        min_order_inr: Number(couponMinOrder) || 0,
        expires_at: couponExpiry || null
      });
      setCouponCode('');
      fetchCoupons();
    } catch (err: any) {
      alert(err.message || 'Failed to create coupon');
    }
  };

  const getWaLink = (c: any) => {
    const clean = String(c.phone || '').replace(/\D/g, '');
    const target = clean.length === 10 ? `91${clean}` : clean;
    const msg = `Namaste ${c.name} ji! 🙏 Thank you for shopping with AAVNI ETHNICWEAR, Jabalpur. We have new bridal & partywear outfits in our collection — let us know if you'd like to see them on WhatsApp Video Call!`;
    return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
  };

  const websiteMembers = customers.filter((c) => {
    if (!onlyWebsiteSignedUp) return Boolean(c.phone || c.email);
    return c.source === 'WEBSITE' || Boolean(c.email) || (c.online_orders_count || 0) > 0 || (c.wishlist_count || 0) > 0;
  });

  const handleCopyContacts = async (type: 'phones' | 'emails') => {
    const list =
      type === 'phones'
        ? websiteMembers.map((c) => c.phone).filter(Boolean)
        : websiteMembers.map((c) => c.email).filter(Boolean);
    if (list.length === 0) {
      alert(`No ${type} found in current list.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(list.join(', '));
      setCopiedNotice(`${list.length} ${type} copied!`);
      setTimeout(() => setCopiedNotice(null), 3000);
    } catch {
      alert('Copy failed — please use Export CSV.');
    }
  };

  const handleExportOffersCsv = () => {
    const headers = ['Name', 'Phone', 'Email', 'City', 'Country', 'Source', 'Tags', 'Wishlist Items', 'Web Orders', 'Total Spent INR', 'Joined'];
    const rows = websiteMembers.map((c) => [
      c.name || '',
      c.phone || '',
      c.email || '',
      c.city || '',
      c.country || 'India',
      c.source || '',
      c.tags || '',
      c.wishlist_count || 0,
      c.online_orders_count || 0,
      (Number(c.total_spent) || 0) + (Number(c.online_spent) || 0),
      c.created_at || ''
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aavni-website-customers-offers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalLtv = customers.reduce((s, c) => s + (Number(c.total_spent) || 0) + (Number(c.online_spent) || 0), 0);

  return (
    <div className="p-6 space-y-6 bg-[#F8F5F0] min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif font-bold text-2xl text-[#30262A] tracking-wide flex items-center gap-2">
            <span>360° Customer CRM & Promo Coupons</span>
            <span className="text-xs font-sans bg-[#681C32] text-white px-2.5 py-0.5 rounded-full font-bold">
              POS + Website Synced
            </span>
          </h1>
          <p className="text-xs text-[#776C70]">
            Every showroom POS customer, online web buyer, and WhatsApp lead in one unified profile
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('CUSTOMERS')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              subTab === 'CUSTOMERS' ? 'bg-[#681C32] text-white' : 'bg-white border border-[#E9DFE2] text-[#776C70]'
            }`}
          >
            Customer Directory ({customers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('WEBSITE_LEADS')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              subTab === 'WEBSITE_LEADS' ? 'bg-[#681C32] text-white' : 'bg-white border border-[#E9DFE2] text-[#776C70]'
            }`}
          >
            Website Signups &amp; Offers ({websiteMembers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('COUPONS')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              subTab === 'COUPONS' ? 'bg-[#681C32] text-white' : 'bg-white border border-[#E9DFE2] text-[#776C70]'
            }`}
          >
            Promo Coupons
          </button>
          {(subTab === 'CUSTOMERS' || subTab === 'WEBSITE_LEADS') && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Customer</span>
            </button>
          )}
        </div>
      </div>

      {subTab === 'CUSTOMERS' ? (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <div className="text-[10px] font-bold uppercase text-[#776C70]">Total CRM Profiles</div>
              <div className="text-2xl font-bold font-mono text-[#681C32] mt-1">{customers.length}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <div className="text-[10px] font-bold uppercase text-[#776C70]">Combined Customer LTV</div>
              <div className="text-2xl font-bold font-mono text-[#28794B] mt-1">{formatINR(totalLtv)}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <div className="text-[10px] font-bold uppercase text-[#776C70]">Online / Web Buyers</div>
              <div className="text-2xl font-bold font-mono text-[#30262A] mt-1">
                {customers.filter((c) => (c.online_orders_count || 0) > 0).length}
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs">
              <div className="text-[10px] font-bold uppercase text-[#776C70]">Pending Credit / Udhaar</div>
              <div className="text-2xl font-bold font-mono text-[#B42332] mt-1">
                {formatINR(customers.reduce((s, c) => s + (Number(c.credit_balance) || 0), 0))}
              </div>
            </div>
          </div>

          {/* Search & Segment Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-[#776C70] absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer name, phone, city, tag..."
                className="w-full pl-9 pr-3 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                className="px-3 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg font-semibold"
              >
                <option value="ALL">All Segments</option>
                {PRESET_TAGS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setFollowupOnly(!followupOnly)}
                className={`px-3 py-1.5 rounded-lg font-bold border cursor-pointer flex items-center space-x-1 ${
                  followupOnly
                    ? 'bg-amber-50 border-amber-500 text-amber-800'
                    : 'bg-white border-[#E9DFE2] text-[#776C70]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Follow-up Due</span>
              </button>
            </div>
          </div>

          {/* Customers Table */}
          <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-xs text-[#776C70]">Loading customer profiles...</div>
            ) : customers.length === 0 ? (
              <div className="p-12 text-center text-xs text-[#776C70]">No customers found matching filters.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F8F5F0] border-b border-[#E9DFE2] text-[10px] font-bold text-[#776C70] uppercase">
                      <th className="p-3">Customer</th>
                      <th className="p-3">Location & Source</th>
                      <th className="p-3">Tags</th>
                      <th className="p-3 text-center">POS Bills</th>
                      <th className="p-3 text-center">Web Orders</th>
                      <th className="p-3 text-right">Total LTV</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DFE2]">
                    {customers.map((c) => {
                      const ltv = (Number(c.total_spent) || 0) + (Number(c.online_spent) || 0);
                      return (
                        <tr key={c.id} className="hover:bg-[#FDFBFA]">
                          <td className="p-3">
                            <button
                              type="button"
                              onClick={() => openCustomer360(c.id)}
                              className="font-bold text-[#681C32] hover:underline text-left cursor-pointer"
                            >
                              {c.name}
                            </button>
                            <div className="font-mono text-[11px] text-[#776C70]">{c.phone}</div>
                            {c.email && (
                              <a href={`mailto:${c.email}`} className="text-[11px] text-indigo-700 hover:underline block truncate max-w-[200px]">
                                {c.email}
                              </a>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="text-[#30262A] font-medium">
                              {c.city || 'Jabalpur'}, {c.country || 'India'}
                            </div>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F8F5F0] border border-[#E9DFE2] font-bold text-[#776C70]">
                              {c.source || 'POS'}
                            </span>
                          </td>
                          <td className="p-3">
                            <div className="flex flex-wrap gap-1">
                              {(c.tags || '')
                                .split(',')
                                .filter((t: string) => t.trim())
                                .map((t: string, i: number) => (
                                  <span key={i} className="px-2 py-0.5 rounded-full bg-[#F6EBF0] text-[#681C32] text-[10px] font-bold">
                                    {t.trim()}
                                  </span>
                                ))}
                            </div>
                          </td>
                          <td className="p-3 text-center font-mono font-bold">{c.total_bills || 0}</td>
                          <td className="p-3 text-center font-mono font-bold text-emerald-700">{c.online_orders_count || 0}</td>
                          <td className="p-3 text-right font-mono font-bold text-[#30262A]">{formatINR(ltv)}</td>
                          <td className="p-3 text-right">
                            <div className="inline-flex items-center space-x-1.5">
                              <button
                                type="button"
                                onClick={() => openCustomer360(c.id)}
                                className="px-2.5 py-1 bg-[#F6EBF0] hover:bg-[#681C32] text-[#681C32] hover:text-white rounded-lg font-bold text-[11px] cursor-pointer"
                              >
                                360° View
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenPosWithCustomer(c)}
                                className="px-2.5 py-1 bg-[#681C32] hover:bg-[#451222] text-white rounded-lg font-bold text-[11px] flex items-center space-x-1 cursor-pointer"
                                title="Open POS Billing for this customer"
                              >
                                <ShoppingCart className="w-3 h-3" />
                                <span>Bill in POS</span>
                              </button>
                              <a
                                href={getWaLink(c)}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
                                title="Send WhatsApp"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : subTab === 'WEBSITE_LEADS' ? (
        /* WEBSITE SIGNUPS & OFFER BROADCAST DIRECTORY */
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-[#E9DFE2] shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-[#776C70] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, mobile number, email, city..."
                  className="w-full pl-9 pr-3 py-1.5 bg-[#F8F5F0] border border-[#E9DFE2] rounded-lg text-xs"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-[#30262A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyWebsiteSignedUp}
                  onChange={(e) => setOnlyWebsiteSignedUp(e.target.checked)}
                  className="accent-[#681C32] w-4 h-4"
                />
                <span>Website Signups &amp; Web Buyers Only</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {copiedNotice && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold">
                  {copiedNotice}
                </span>
              )}
              <button
                type="button"
                onClick={() => handleCopyContacts('phones')}
                className="px-3 py-1.5 rounded-lg bg-[#FFF5F7] border border-[#E9DFE2] hover:border-[#681C32] text-[#681C32] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Phones (Offers)</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyContacts('emails')}
                className="px-3 py-1.5 rounded-lg bg-[#FFF5F7] border border-[#E9DFE2] hover:border-[#681C32] text-[#681C32] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Copy Emails</span>
              </button>
              <button
                type="button"
                onClick={handleExportOffersCsv}
                className="px-3.5 py-1.5 rounded-lg bg-[#681C32] hover:bg-[#451222] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-xs text-[#776C70]">Loading website members...</div>
            ) : websiteMembers.length === 0 ? (
              <div className="p-12 text-center text-xs text-[#776C70]">
                No website signups yet. Customers signing up on /account or saving their Wishlist will appear here automatically.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F8F5F0] border-b border-[#E9DFE2] text-[10px] font-bold text-[#776C70] uppercase">
                      <th className="p-3">Customer Name</th>
                      <th className="p-3">Contact Number</th>
                      <th className="p-3">Email Address</th>
                      <th className="p-3">Location</th>
                      <th className="p-3 text-center">Wishlist</th>
                      <th className="p-3 text-center">Orders</th>
                      <th className="p-3 text-right">Total LTV</th>
                      <th className="p-3 text-right">Quick Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DFE2]">
                    {websiteMembers.map((c) => {
                      const ltv = (Number(c.total_spent) || 0) + (Number(c.online_spent) || 0);
                      return (
                        <tr key={c.id} className="hover:bg-[#FDFBFA]">
                          <td className="p-3">
                            <button
                              type="button"
                              onClick={() => openCustomer360(c.id)}
                              className="font-bold text-[#681C32] hover:underline text-left cursor-pointer"
                            >
                              {c.name}
                            </button>
                            <div className="text-[10px] text-[#776C70]">
                              {c.source || 'POS'} {c.welcome_email_sent ? '• Welcome Sent ✓' : ''}
                            </div>
                          </td>
                          <td className="p-3 font-mono font-bold">
                            <a href={`tel:+91${String(c.phone || '').replace(/\D/g, '').slice(-10)}`} className="text-[#30262A] hover:text-[#681C32] underline">
                              {c.phone}
                            </a>
                          </td>
                          <td className="p-3">
                            {c.email ? (
                              <a href={`mailto:${c.email}`} className="text-indigo-700 hover:underline font-medium">
                                {c.email}
                              </a>
                            ) : (
                              <span className="text-gray-400 italic">Not provided</span>
                            )}
                          </td>
                          <td className="p-3 text-[#30262A]">
                            {c.city || 'India'}, {c.country || 'India'}
                          </td>
                          <td className="p-3 text-center">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF5F7] text-[#D14175] font-bold">
                              <Heart className="w-3 h-3 fill-[#D14175]" />
                              {c.wishlist_count || 0}
                            </span>
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-emerald-700">
                            {c.online_orders_count || 0}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-[#30262A]">
                            {formatINR(ltv)}
                          </td>
                          <td className="p-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <a
                                href={getWaLink(c)}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1"
                              >
                                <MessageCircle className="w-3 h-3" />
                                <span>Offer WA</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => openCustomer360(c.id)}
                                className="px-2.5 py-1 bg-[#F6EBF0] text-[#681C32] rounded-lg text-[11px] font-bold cursor-pointer"
                              >
                                Profile
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* PROMO COUPONS MANAGER */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <form onSubmit={handleCreateCoupon} className="bg-white p-5 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-3 text-xs h-fit">
            <h3 className="font-serif font-bold text-base text-[#30262A] border-b pb-2">Create Promo Coupon</h3>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Coupon Code *</label>
              <input
                type="text"
                required
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="e.g. BRIDAL10 or AAVNI500"
                className="w-full px-3 py-2 bg-[#F8F5F0] border rounded-lg font-mono font-bold uppercase"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-[#776C70] uppercase mb-1">Type</label>
                <select
                  value={couponType}
                  onChange={(e) => setCouponType(e.target.value as any)}
                  className="w-full px-3 py-2 bg-[#F8F5F0] border rounded-lg font-semibold"
                >
                  <option value="FLAT">Flat ₹ Off</option>
                  <option value="PERCENT">% Percent Off</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#776C70] uppercase mb-1">Value *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={couponValue}
                  onChange={(e) => setCouponValue(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F5F0] border rounded-lg font-mono font-bold"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-[#776C70] uppercase mb-1">Min Order (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={couponMinOrder}
                  onChange={(e) => setCouponMinOrder(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F5F0] border rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-[#776C70] uppercase mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={couponExpiry}
                  onChange={(e) => setCouponExpiry(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F5F0] border rounded-lg"
                />
              </div>
            </div>
            <button type="submit" className="w-full py-2.5 bg-[#681C32] text-white rounded-xl font-bold cursor-pointer">
              + Create Active Coupon
            </button>
          </form>

          <div className="md:col-span-2 bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
            <div className="p-4 bg-[#F8F5F0] border-b font-bold text-xs text-[#30262A]">
              Active Website Promo Codes ({coupons.length})
            </div>
            {coupons.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#776C70]">No promo coupons created yet.</div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b text-[10px] font-bold text-[#776C70] uppercase">
                    <th className="p-3">Code</th>
                    <th className="p-3">Discount</th>
                    <th className="p-3">Min Order</th>
                    <th className="p-3">Expires</th>
                    <th className="p-3 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DFE2]">
                  {coupons.map((cp) => (
                    <tr key={cp.id}>
                      <td className="p-3 font-mono font-bold text-[#681C32]">{cp.code}</td>
                      <td className="p-3 font-bold">
                        {cp.discount_type === 'PERCENT' ? `${cp.discount_value}% OFF` : `${formatINR(cp.discount_value)} OFF`}
                      </td>
                      <td className="p-3 font-mono">{formatINR(cp.min_order_inr)}</td>
                      <td className="p-3 text-[#776C70]">{cp.expires_at || 'No Expiry'}</td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.delete(`/crm/coupons/${cp.id}`);
                            fetchCoupons();
                          }}
                          className="text-red-600 hover:text-red-800 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* 360° CUSTOMER PROFILE MODAL / DRAWER */}
      {selectedProfile && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-hidden shadow-2xl border border-[#E9DFE2] flex flex-col">
            <div className="px-6 py-4 bg-[#681C32] text-white flex items-center justify-between">
              <div>
                <h2 className="font-serif font-bold text-lg">{selectedProfile.customer.name}</h2>
                <p className="text-xs text-white/80 font-mono">
                  {selectedProfile.customer.phone} • {selectedProfile.customer.city}, {selectedProfile.customer.country || 'India'}
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    const cust = selectedProfile.customer;
                    setSelectedProfile(null);
                    onOpenPosWithCustomer(cust);
                  }}
                  className="px-3 py-1.5 bg-amber-400 text-stone-950 rounded-lg text-xs font-bold flex items-center space-x-1 cursor-pointer"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>Bill in POS</span>
                </button>
                <a
                  href={getWaLink(selectedProfile.customer)}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold flex items-center space-x-1"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
                <button type="button" onClick={() => setSelectedProfile(null)} className="p-1 text-white/80 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {profileLoading ? (
              <div className="p-12 text-center text-xs">Loading 360° history...</div>
            ) : (
              <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                {/* Left: CRM Metadata & Measurements */}
                <div className="space-y-4">
                  <div className="p-4 bg-[#F8F5F0] rounded-xl border border-[#E9DFE2] space-y-3">
                    <h3 className="font-bold text-[#30262A] uppercase tracking-wider">CRM Tags, Wedding & Measurements</h3>
                    <div>
                      <label className="block font-bold text-[#776C70] mb-1">Tags (comma separated)</label>
                      <input
                        type="text"
                        value={editTags}
                        onChange={(e) => setEditTags(e.target.value)}
                        placeholder="VIP Bridal, Partywear, NRI..."
                        className="w-full px-3 py-1.5 bg-white border rounded-lg"
                      />
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {PRESET_TAGS.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              const parts = editTags.split(',').map((x) => x.trim()).filter(Boolean);
                              if (!parts.includes(t)) setEditTags([...parts, t].join(', '));
                            }}
                            className="px-2 py-0.5 bg-white border border-[#E9DFE2] rounded text-[10px] font-semibold hover:border-[#681C32] cursor-pointer"
                          >
                            + {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#776C70] mb-1">Wedding / Event Date</label>
                      <input
                        type="date"
                        value={editWeddingDate}
                        onChange={(e) => setEditWeddingDate(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#776C70] mb-1">Saved Custom Measurements</label>
                      <textarea
                        rows={2}
                        value={editMeasurements}
                        onChange={(e) => setEditMeasurements(e.target.value)}
                        placeholder="Bust: 36, Waist: 30, Length: 42, Sleeve..."
                        className="w-full px-3 py-1.5 bg-white border rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#776C70] mb-1">Stylist Notes</label>
                      <textarea
                        rows={2}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border rounded-lg"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={savingProfile}
                      onClick={handleSaveProfile}
                      className="w-full py-2 bg-[#681C32] text-white rounded-lg font-bold cursor-pointer"
                    >
                      {savingProfile ? 'Saving...' : 'Save CRM Profile'}
                    </button>
                  </div>

                  {/* Log Interaction */}
                  <form onSubmit={handleLogInteraction} className="p-4 bg-white rounded-xl border border-[#E9DFE2] space-y-2.5">
                    <h3 className="font-bold text-[#30262A] uppercase tracking-wider">Log Follow-Up / Call Note</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={intChannel}
                        onChange={(e) => setIntChannel(e.target.value as any)}
                        className="px-2.5 py-1.5 bg-[#F8F5F0] border rounded-lg font-semibold"
                      >
                        <option value="WHATSAPP">WhatsApp</option>
                        <option value="VIDEO_CALL">Video Call</option>
                        <option value="SHOWROOM">Showroom Visit</option>
                        <option value="CALL">Phone Call</option>
                      </select>
                      <input
                        type="date"
                        value={intFollowup}
                        onChange={(e) => setIntFollowup(e.target.value)}
                        className="px-2.5 py-1.5 bg-[#F8F5F0] border rounded-lg"
                        title="Next follow-up date"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={intSummary}
                      onChange={(e) => setIntSummary(e.target.value)}
                      placeholder="Summary (e.g. Liked Maroon Lehenga, wants trial on Sunday)"
                      className="w-full px-3 py-1.5 bg-[#F8F5F0] border rounded-lg"
                    />
                    <button type="submit" disabled={loggingInt} className="w-full py-2 bg-stone-900 text-white rounded-lg font-bold cursor-pointer">
                      {loggingInt ? 'Logging...' : '+ Add Interaction'}
                    </button>
                  </form>
                </div>

                {/* Right: Unified Purchase & Interaction History */}
                <div className="space-y-4">
                  <div className="p-4 bg-white rounded-xl border border-[#E9DFE2] space-y-2">
                    <h3 className="font-bold text-[#681C32] flex items-center gap-1.5">
                      <Receipt className="w-4 h-4" />
                      <span>Showroom POS Bills ({selectedProfile.invoices?.length || 0})</span>
                    </h3>
                    {selectedProfile.invoices?.length === 0 ? (
                      <p className="text-[#776C70]">No offline POS bills yet.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {selectedProfile.invoices.map((inv: any) => (
                          <div key={inv.id} className="p-2 bg-[#F8F5F0] rounded-lg flex justify-between">
                            <div>
                              <span className="font-mono font-bold text-[#681C32]">{inv.invoice_number}</span>
                              <div className="text-[10px] text-[#776C70]">
                                {new Date(inv.invoice_date).toLocaleDateString('en-IN')} • {inv.payment_modes}
                              </div>
                            </div>
                            <span className="font-mono font-bold">{formatINR(inv.grand_total)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-4 bg-white rounded-xl border border-[#E9DFE2] space-y-2">
                    <h3 className="font-bold text-emerald-700 flex items-center gap-1.5">
                      <Globe className="w-4 h-4" />
                      <span>Website Orders ({selectedProfile.onlineOrders?.length || 0})</span>
                    </h3>
                    {selectedProfile.onlineOrders?.length === 0 ? (
                      <p className="text-[#776C70]">No website orders yet.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {selectedProfile.onlineOrders.map((ord: any) => (
                          <div key={ord.id} className="p-2 bg-emerald-50/60 rounded-lg flex justify-between">
                            <div>
                              <span className="font-mono font-bold text-emerald-800">{ord.order_number}</span>
                              <div className="text-[10px] text-[#776C70]">
                                {ord.order_status} • {ord.payment_status} ({ord.country})
                              </div>
                            </div>
                            <span className="font-mono font-bold">{formatINR(ord.grand_total_inr)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-4 bg-white rounded-xl border border-[#E9DFE2] space-y-2">
                    <h3 className="font-bold text-[#30262A]">Interaction & Follow-up Log</h3>
                    {selectedProfile.interactions?.length === 0 ? (
                      <p className="text-[#776C70]">No interactions logged yet.</p>
                    ) : (
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {selectedProfile.interactions.map((it: any) => (
                          <div key={it.id} className="p-2 bg-[#F8F5F0] rounded-lg border border-[#E9DFE2]">
                            <div className="flex justify-between text-[10px] font-bold text-[#681C32]">
                              <span>{it.channel}</span>
                              <span>{new Date(it.created_at).toLocaleDateString('en-IN')}</span>
                            </div>
                            <div className="text-[#30262A] mt-0.5">{it.summary}</div>
                            {it.next_followup_date && (
                              <div className="text-[10px] text-amber-800 font-semibold mt-0.5">
                                Follow-up: {it.next_followup_date}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={handleCreateCustomer} className="bg-white rounded-2xl w-full max-w-md p-6 space-y-3 text-xs shadow-2xl">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-serif font-bold text-base">Add CRM Customer</h3>
              <button type="button" onClick={() => setShowAddModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Customer Name *" className="w-full p-2 bg-[#F8F5F0] border rounded-lg" />
            <input required value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="Phone / WhatsApp *" className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono" />
            <div className="grid grid-cols-2 gap-2">
              <input value={newCity} onChange={(e) => setNewCity(e.target.value)} placeholder="City" className="w-full p-2 bg-[#F8F5F0] border rounded-lg" />
              <input value={newCountry} onChange={(e) => setNewCountry(e.target.value)} placeholder="Country" className="w-full p-2 bg-[#F8F5F0] border rounded-lg" />
            </div>
            <input value={newTags} onChange={(e) => setNewTags(e.target.value)} placeholder="Tags (e.g. VIP Bridal)" className="w-full p-2 bg-[#F8F5F0] border rounded-lg" />
            <button type="submit" className="w-full py-2.5 bg-[#681C32] text-white rounded-xl font-bold cursor-pointer">Save Customer</button>
          </form>
        </div>
      )}
    </div>
  );
};
