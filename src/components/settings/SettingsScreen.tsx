import React, { useState, useEffect } from 'react';
import { StoreSettings } from '../../types';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import {
  Settings,
  Database,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Trash2,
  Sparkles,
  Globe,
  ExternalLink,
  Copy,
  RefreshCw
} from 'lucide-react';
import { WORLD_CURRENCIES, formatWorldCurrency } from '../storefront/worldCurrencies';

export const SettingsScreen: React.FC = () => {
  const { settings, refreshSettings } = useAuth();
  const [formData, setFormData] = useState<Partial<StoreSettings>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [testingRzp, setTestingRzp] = useState(false);
  const [rzpStatus, setRzpStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testingSr, setTestingSr] = useState(false);
  const [srStatus, setSrStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [syncingFx, setSyncingFx] = useState(false);
  const [fxSyncStatus, setFxSyncStatus] = useState<string | null>(null);
  const [adminPreviewInr, setAdminPreviewInr] = useState<number>(8999);
  const [adminPreviewCurr, setAdminPreviewCurr] = useState<string>('CAD');

  const handleSyncFxRates = async () => {
    setSyncingFx(true);
    setFxSyncStatus(null);
    try {
      const res = await api.post<{
        synced: boolean;
        rates: Record<string, number>;
        currencyCount: number;
        source: string;
        updatedAt?: string;
      }>('/settings/sync-rates', {});
      setFormData((prev) => ({
        ...prev,
        usd_rate: res.rates.USD ? Number(res.rates.USD.toFixed(2)) : prev.usd_rate,
        cad_rate: res.rates.CAD ? Number(res.rates.CAD.toFixed(2)) : prev.cad_rate,
        gbp_rate: res.rates.GBP ? Number(res.rates.GBP.toFixed(2)) : prev.gbp_rate,
        eur_rate: res.rates.EUR ? Number(res.rates.EUR.toFixed(2)) : prev.eur_rate,
        aed_rate: res.rates.AED ? Number(res.rates.AED.toFixed(2)) : prev.aed_rate,
        currency_rates: res.rates,
        exchange_rates_updated_at: res.updatedAt || prev.exchange_rates_updated_at
      }));
      await refreshSettings();
      setFxSyncStatus(`Synced ${res.currencyCount} world currencies cleanly (${res.source})`);
    } catch (err: any) {
      setFxSyncStatus(err.message || 'Could not sync live exchange rates');
    } finally {
      setSyncingFx(false);
    }
  };

  const handleTestShiprocket = async () => {
    setTestingSr(true);
    setSrStatus(null);
    try {
      const res = await api.post<{ connected: boolean; message: string }>('/shipping/test', {
        shiprocket_email: formData.shiprocket_email,
        shiprocket_password: formData.shiprocket_password,
      });
      setSrStatus({ ok: true, text: res.message || 'Shiprocket connected!' });
    } catch (err: any) {
      setSrStatus({ ok: false, text: err.message || 'Shiprocket API test failed' });
    } finally {
      setTestingSr(false);
    }
  };

  const handleTestRazorpay = async () => {
    setTestingRzp(true);
    setRzpStatus(null);
    try {
      const res = await api.post<{ connected: boolean; mode: string; message: string }>('/payments/razorpay/test', {
        razorpay_key_id: formData.razorpay_key_id,
        razorpay_key_secret: formData.razorpay_key_secret,
      });
      setRzpStatus({ ok: true, text: res.message || `Connected (${res.mode})` });
    } catch (err: any) {
      setRzpStatus({ ok: false, text: err.message || 'Razorpay API test failed' });
    } finally {
      setTestingRzp(false);
    }
  };

  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  const handleChange = (field: keyof StoreSettings, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await api.put('/settings', formData);
      await refreshSettings();
      setMessage({ type: 'success', text: 'Store settings updated successfully' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to save settings' });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = () => {
    window.open('/api/settings/backup/download', '_blank');
  };

  const handleExportJSON = () => {
    window.open('/api/settings/backup/json', '_blank');
  };

  const handleSeedDemo = async () => {
    if (confirm('Load demo products, sample suppliers, and sample catalog?')) {
      try {
        await api.post('/settings/demo-data/seed');
        setMessage({ type: 'success', text: 'Demo data seeded successfully.' });
      } catch (err: any) {
        setMessage({ type: 'error', text: err.message || 'Failed to seed demo data' });
      }
    }
  };

  const handleClearDemo = async () => {
    if (confirm('Are you sure you want to clear DEMO items? Real business records will be preserved.')) {
      try {
        await api.post('/settings/demo-data/clear');
        setMessage({ type: 'success', text: 'Demo data cleared. Store is ready for live inventory.' });
      } catch (err: any) {
        setMessage({ type: 'error', text: err.message || 'Failed to clear demo data' });
      }
    }
  };

  return (
    <div className="p-6 space-y-6 bg-[#F8F5F0] min-h-[calc(100vh-4rem)] max-w-5xl">
      <div>
        <h1 className="font-serif font-bold text-2xl text-[#30262A] tracking-wide">
          Store Configuration & Database Maintenance
        </h1>
        <p className="text-xs text-[#776C70]">
          Manage legal identity, GSTIN settings, invoice sequence, printer defaults, and local backups
        </p>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center space-x-2 ${
            message.type === 'success'
              ? 'bg-green-50 border-green-200 text-[#28794B]'
              : 'bg-red-50 border-red-200 text-[#B42332]'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{message.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Store Brand & Identity */}
        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
          <h2 className="font-serif font-bold text-base text-[#30262A] border-b pb-2 flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#681C32]"></span>
            <span>Store Brand & Contact Information</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Trade Brand Name *</label>
              <input
                type="text"
                required
                value={formData.brand_name || ''}
                onChange={(e) => handleChange('brand_name', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-bold text-sm"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Legal Business Name</label>
              <input
                type="text"
                value={formData.legal_name || ''}
                onChange={(e) => handleChange('legal_name', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-bold text-[#776C70] uppercase mb-1">Store Address *</label>
              <input
                type="text"
                required
                value={formData.address || ''}
                onChange={(e) => handleChange('address', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">City / District</label>
              <input
                type="text"
                value={formData.city || ''}
                onChange={(e) => handleChange('city', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">State & Code</label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={formData.state || ''}
                  onChange={(e) => handleChange('state', e.target.value)}
                  className="flex-1 p-2 bg-[#F8F5F0] border rounded-lg"
                />
                <input
                  type="text"
                  value={formData.state_code || ''}
                  onChange={(e) => handleChange('state_code', e.target.value)}
                  className="w-16 p-2 bg-[#F8F5F0] border rounded-lg font-mono text-center font-bold"
                  title="State Code (MP = 23)"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Store Contact Phone *</label>
              <input
                type="text"
                required
                value={formData.phone || ''}
                onChange={(e) => handleChange('phone', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Contact Email</label>
              <input
                type="email"
                value={formData.email || ''}
                onChange={(e) => handleChange('email', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* GST Configuration */}
        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
          <h2 className="font-serif font-bold text-base text-[#30262A] border-b pb-2 flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#681C32]"></span>
            <span>Indian GST Invoicing Configuration</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">
                Store GSTIN (15 Digits)
              </label>
              <input
                type="text"
                maxLength={15}
                value={formData.gstin || ''}
                onChange={(e) => handleChange('gstin', e.target.value.toUpperCase())}
                placeholder="Leave blank if unregistered"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono uppercase font-bold text-[#681C32]"
              />
              <p className="text-[10px] text-[#776C70] mt-1">
                {formData.gstin?.length === 15 ? (
                  <span className="text-[#28794B] font-bold">✓ Valid 15-character GST format</span>
                ) : (
                  <span>If unconfigured, store issues legal Non-GST Retail Bills of Supply.</span>
                )}
              </p>
            </div>

            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Tax Calculation Mode</label>
              <select
                value={formData.tax_calculation_mode || 'inclusive'}
                onChange={(e) => handleChange('tax_calculation_mode', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-semibold"
              >
                <option value="inclusive">Inclusive (Prices include GST, reverse-calculated)</option>
                <option value="exclusive">Exclusive (Tax added on top of bill subtotal)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Invoice Numbering & Printer Defaults */}
        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
          <h2 className="font-serif font-bold text-base text-[#30262A] border-b pb-2 flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#681C32]"></span>
            <span>Invoice Numbering & Printing Preferences</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Invoice Prefix Series</label>
              <input
                type="text"
                value={formData.invoice_prefix || 'AE/24-25/'}
                onChange={(e) => handleChange('invoice_prefix', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Next Bill Sequence #</label>
              <input
                type="number"
                min="1"
                value={formData.invoice_next_seq || 1}
                onChange={(e) => handleChange('invoice_next_seq', Number(e.target.value))}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Default Receipt Format</label>
              <select
                value={formData.default_print_format || 'thermal-80'}
                onChange={(e) => handleChange('default_print_format', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-semibold"
              >
                <option value="thermal-80">80mm Thermal Receipt (Standard POS)</option>
                <option value="thermal-58">58mm Thermal Receipt (Compact POS)</option>
                <option value="a4">A4 Full Color Tax Invoice</option>
              </select>
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-bold text-[#776C70] uppercase mb-1">Store Return / Exchange Policy</label>
            <input
              type="text"
              value={formData.return_policy || ''}
              onChange={(e) => handleChange('return_policy', e.target.value)}
              className="w-full p-2 bg-[#F8F5F0] border rounded-lg"
            />
          </div>
        </div>

        {/* Banking & UPI */}
        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
          <h2 className="font-serif font-bold text-base text-[#30262A] border-b pb-2 flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#681C32]"></span>
            <span>Banking & Payment Coordinates</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Bank Name</label>
              <input
                type="text"
                value={formData.bank_name || ''}
                onChange={(e) => handleChange('bank_name', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Account Number</label>
              <input
                type="text"
                value={formData.bank_account || ''}
                onChange={(e) => handleChange('bank_account', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">IFSC Code</label>
              <input
                type="text"
                value={formData.bank_ifsc || ''}
                onChange={(e) => handleChange('bank_ifsc', e.target.value.toUpperCase())}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono uppercase"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">UPI ID for QR</label>
              <input
                type="text"
                value={formData.upi_id || ''}
                onChange={(e) => handleChange('upi_id', e.target.value)}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono text-[#681C32] font-bold"
              />
            </div>
          </div>
        </div>

        {/* Online Storefront, WhatsApp & Meta Ads Configuration */}
        <div className="bg-white p-6 rounded-2xl border-2 border-[#681C32]/20 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <h2 className="font-serif font-bold text-base text-[#30262A] flex items-center space-x-2">
              <Globe className="w-4 h-4 text-[#681C32]" />
              <span>Online Storefront, WhatsApp & Meta Ads Configuration</span>
            </h2>
            <div className="flex items-center space-x-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/`;
                  navigator.clipboard?.writeText(url);
                  alert(`Customer Website Link Copied: ${url}`);
                }}
                className="px-2.5 py-1 bg-[#F8F5F0] border border-[#E9DFE2] hover:border-[#681C32] text-[#30262A] rounded-lg font-bold flex items-center space-x-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-[#681C32]" />
                <span>Copy Website Link</span>
              </button>
              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 bg-[#681C32] text-white rounded-lg font-bold flex items-center space-x-1"
              >
                <span>Open Customer Website</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">
                WhatsApp Business Number (For Online Inquiries)
              </label>
              <input
                type="text"
                value={formData.whatsapp_number ?? '7441114154'}
                onChange={(e) => handleChange('whatsapp_number', e.target.value)}
                placeholder="7441114154"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono font-bold text-emerald-700"
              />
              <p className="text-[10px] text-[#776C70] mt-1">
                All WhatsApp & Video Call buttons on /shop send inquiries to this number.
              </p>
            </div>

            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">
                Meta Pixel ID (Facebook / Instagram Ads)
              </label>
              <input
                type="text"
                value={formData.meta_pixel_id || ''}
                onChange={(e) => handleChange('meta_pixel_id', e.target.value)}
                placeholder="e.g. 123456789012345 (Optional)"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
              <p className="text-[10px] text-[#776C70] mt-1">
                Automatically fires PageView, ViewContent, and Lead events on /shop.
              </p>
            </div>

            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">
                Landing Page Hero Headline
              </label>
              <input
                type="text"
                value={formData.hero_title || ''}
                onChange={(e) => handleChange('hero_title', e.target.value)}
                placeholder="Partywear & Bridal Couture"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">
                Showroom Google Maps Link
              </label>
              <input
                type="url"
                value={formData.google_maps_url || ''}
                onChange={(e) => handleChange('google_maps_url', e.target.value)}
                placeholder="https://maps.app.goo.gl/qKH6fthpK8MaMdXZ6"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-[#776C70] uppercase mb-1">
                Landing Page Hero Subtitle
              </label>
              <input
                type="text"
                value={formData.hero_subtitle || ''}
                onChange={(e) => handleChange('hero_subtitle', e.target.value)}
                placeholder="Handcrafted Lehengas, Designer Anarkalis & Festive Gowns starting ₹4,999..."
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-[#776C70] uppercase mb-1">
                Hero Banner Background Image URL (Optional)
              </label>
              <input
                type="url"
                value={formData.hero_banner_url || ''}
                onChange={(e) => handleChange('hero_banner_url', e.target.value)}
                placeholder="https://... (Leave blank for royal maroon & gold boutique banner)"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg"
              />
            </div>

            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">
                Cloudinary Cloud Name (Permanent Photos)
              </label>
              <input
                type="text"
                value={formData.cloudinary_cloud_name || ''}
                onChange={(e) => handleChange('cloudinary_cloud_name', e.target.value)}
                placeholder="e.g. dxyz123abc (Optional)"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">
                Cloudinary Unsigned Upload Preset
              </label>
              <input
                type="text"
                value={formData.cloudinary_upload_preset || ''}
                onChange={(e) => handleChange('cloudinary_upload_preset', e.target.value)}
                placeholder="e.g. aavni_unsigned (Optional)"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
          </div>
        </div>

        {/* Razorpay Payments & Partial COD Configuration */}
        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <h2 className="font-serif font-bold text-base text-[#30262A] flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
              <span>Razorpay Payment Gateway, Global Cards &amp; AAVNI UPI QR</span>
            </h2>
            <button
              type="button"
              onClick={handleTestRazorpay}
              disabled={testingRzp}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {testingRzp ? 'Testing API...' : 'Test Razorpay Connection'}
            </button>
          </div>

          {rzpStatus && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                rzpStatus.ok
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border border-red-200 text-red-700'
              }`}
            >
              {rzpStatus.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{rzpStatus.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Razorpay Key ID</label>
              <input
                type="text"
                value={formData.razorpay_key_id || ''}
                onChange={(e) => handleChange('razorpay_key_id', e.target.value)}
                placeholder="rzp_test_... or rzp_live_..."
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Razorpay Key Secret</label>
              <input
                type="password"
                value={formData.razorpay_key_secret || ''}
                onChange={(e) => handleChange('razorpay_key_secret', e.target.value)}
                placeholder="Enter Razorpay Key Secret"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Webhook Secret (Optional)</label>
              <input
                type="password"
                value={formData.razorpay_webhook_secret || ''}
                onChange={(e) => handleChange('razorpay_webhook_secret', e.target.value)}
                placeholder="Verify payment.captured events"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Partial COD Token Advance (₹)</label>
              <input
                type="number"
                min="100"
                value={formData.token_advance_amount ?? 1000}
                onChange={(e) => handleChange('token_advance_amount', Number(e.target.value))}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono font-bold text-[#681C32]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">India Domestic Shipping Charge (₹)</label>
              <input
                type="number"
                min="0"
                value={formData.domestic_shipping_inr ?? 0}
                onChange={(e) => handleChange('domestic_shipping_inr', Number(e.target.value))}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center space-x-2 cursor-pointer font-bold text-[#30262A]">
                <input
                  type="checkbox"
                  checked={Boolean(formData.razorpay_multi_currency)}
                  onChange={(e) => handleChange('razorpay_multi_currency', e.target.checked ? 1 : 0)}
                  className="w-4 h-4 accent-[#681C32]"
                />
                <span>Accept All 125+ World Currencies directly (CAD, USD, GBP, EUR, AED, AUD, etc.)</span>
              </label>
            </div>

            <div className="md:col-span-3 flex flex-wrap gap-6 pt-1">
              <label className="flex items-center space-x-2 cursor-pointer font-bold text-[#30262A]">
                <input
                  type="checkbox"
                  checked={formData.enable_partial_cod !== 0}
                  onChange={(e) => handleChange('enable_partial_cod', e.target.checked ? 1 : 0)}
                  className="w-4 h-4 accent-[#681C32]"
                />
                <span>Enable Partial COD (Token Advance + Cash on Delivery)</span>
              </label>

              <label className="flex items-center space-x-2 cursor-pointer font-bold text-[#30262A]">
                <input
                  type="checkbox"
                  checked={Boolean(formData.enable_full_cod)}
                  onChange={(e) => handleChange('enable_full_cod', e.target.checked ? 1 : 0)}
                  className="w-4 h-4 accent-[#681C32]"
                />
                <span>Allow 100% Free COD (India)</span>
              </label>
            </div>

            <div className="md:col-span-3 p-3 bg-[#FCF9F6] border border-[#EFE4E8] rounded-xl text-[11px] text-[#5C4F53] space-y-1">
              <p className="font-bold text-[#30262A]">Checklist inside your Razorpay Dashboard (for Global Cards &amp; AAVNI QR Name):</p>
              <p>1. <strong>UPI QR Name:</strong> Under <em>Account &amp; Settings → Business Profile</em>, set Billing Label / Business Name to <strong>AAVNI ETHNICWEAR</strong> (GPay/PhonePe/Paytm shows this name on QR scan).</p>
              <p>2. <strong>World Credit &amp; Debit Cards:</strong> Under <em>Account &amp; Settings → Payment Methods</em>, enable <strong>International Payments</strong> (Visa, Mastercard, Amex, Diners).</p>
            </div>
          </div>
        </div>

        {/* Shiprocket & International Export Configuration */}
        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <h2 className="font-serif font-bold text-base text-[#30262A] flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span>
              <span>Shiprocket Courier, International Export (IEC/LUT) & Currency</span>
            </h2>
            <button
              type="button"
              onClick={handleTestShiprocket}
              disabled={testingSr}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {testingSr ? 'Testing Shiprocket...' : 'Test Shiprocket Connection'}
            </button>
          </div>

          {srStatus && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                srStatus.ok
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border border-red-200 text-red-700'
              }`}
            >
              {srStatus.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{srStatus.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Shiprocket API Email</label>
              <input
                type="email"
                value={formData.shiprocket_email || ''}
                onChange={(e) => handleChange('shiprocket_email', e.target.value)}
                placeholder="api-user@aavniethnicwear.com"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Shiprocket API Password</label>
              <input
                type="password"
                value={formData.shiprocket_password || ''}
                onChange={(e) => handleChange('shiprocket_password', e.target.value)}
                placeholder="API user password"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Pickup Location & Pincode</label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={formData.pickup_location_name || 'work'}
                  onChange={(e) => handleChange('pickup_location_name', e.target.value)}
                  className="flex-1 p-2 bg-[#F8F5F0] border rounded-lg"
                />
                <input
                  type="text"
                  value={formData.pickup_pincode || '482001'}
                  onChange={(e) => handleChange('pickup_pincode', e.target.value)}
                  className="w-24 p-2 bg-[#F8F5F0] border rounded-lg font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">DGFT IEC Code (10 Digits)</label>
              <input
                type="text"
                value={formData.iec_code || ''}
                onChange={(e) => handleChange('iec_code', e.target.value.toUpperCase())}
                placeholder="For International Shiprocket X"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono uppercase"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">GST LUT Reference (RFD-11)</label>
              <input
                type="text"
                value={formData.gst_lut_number || ''}
                onChange={(e) => handleChange('gst_lut_number', e.target.value.toUpperCase())}
                placeholder="Zero-Rated Export LUT #"
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono uppercase"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">Intl Flat / Free Above (₹)</label>
              <div className="flex space-x-2">
                <input
                  type="number"
                  value={formData.intl_shipping_flat_inr ?? 2800}
                  onChange={(e) => handleChange('intl_shipping_flat_inr', Number(e.target.value))}
                  className="w-1/2 p-2 bg-[#F8F5F0] border rounded-lg font-mono"
                  title="International flat shipping in INR"
                />
                <input
                  type="number"
                  value={formData.intl_free_above_inr ?? 25000}
                  onChange={(e) => handleChange('intl_free_above_inr', Number(e.target.value))}
                  className="w-1/2 p-2 bg-[#F8F5F0] border rounded-lg font-mono"
                  title="Free international shipping threshold in INR"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">1 USD ($) in ₹ INR</label>
              <input
                type="number"
                step="0.1"
                value={formData.usd_rate ?? 84.5}
                onChange={(e) => handleChange('usd_rate', Number(e.target.value))}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">1 CAD (CA$) in ₹ INR</label>
              <input
                type="number"
                step="0.1"
                value={formData.cad_rate ?? 61.5}
                onChange={(e) => handleChange('cad_rate', Number(e.target.value))}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">1 GBP (£) in ₹ INR</label>
              <input
                type="number"
                step="0.1"
                value={formData.gbp_rate ?? 107}
                onChange={(e) => handleChange('gbp_rate', Number(e.target.value))}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">1 EUR (€) in ₹ INR</label>
              <input
                type="number"
                step="0.1"
                value={formData.eur_rate ?? 91.5}
                onChange={(e) => handleChange('eur_rate', Number(e.target.value))}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#776C70] uppercase mb-1">1 AED in ₹ INR</label>
              <input
                type="number"
                step="0.1"
                value={formData.aed_rate ?? 23}
                onChange={(e) => handleChange('aed_rate', Number(e.target.value))}
                className="w-full p-2 bg-[#F8F5F0] border rounded-lg font-mono"
              />
            </div>
            <div className="flex flex-col justify-end">
              <button
                type="button"
                onClick={handleSyncFxRates}
                disabled={syncingFx}
                className="w-full p-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingFx ? 'animate-spin' : ''}`} />
                <span>{syncingFx ? 'Syncing Rates...' : 'Sync 125+ Live World Rates'}</span>
              </button>
              {fxSyncStatus && (
                <p className="text-[10px] text-emerald-700 font-semibold mt-1">{fxSyncStatus}</p>
              )}
            </div>

            <div className="md:col-span-3 p-3.5 bg-[#FCF9F6] border border-[#E9DFE2] rounded-xl space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#681C32] flex items-center gap-1.5">
                  <Globe className="w-4 h-4" />
                  <span>Instant Admin INR → World Currency Preview</span>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-[#776C70]">₹ INR:</span>
                    <input
                      type="number"
                      min="1"
                      value={adminPreviewInr}
                      onChange={(e) => setAdminPreviewInr(Number(e.target.value) || 0)}
                      className="w-28 p-1.5 bg-white border border-[#E9DFE2] rounded-lg font-mono font-bold text-[#30262A]"
                    />
                  </div>
                  <select
                    value={adminPreviewCurr}
                    onChange={(e) => setAdminPreviewCurr(e.target.value)}
                    className="p-1.5 bg-white border border-[#E9DFE2] rounded-lg font-bold text-[#30262A]"
                  >
                    {WORLD_CURRENCIES.filter((c) => c.code !== 'INR').map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.code} - {c.country}
                      </option>
                    ))}
                  </select>
                  <span className="px-2.5 py-1.5 bg-[#681C32] text-white rounded-lg font-mono font-bold">
                    {formatWorldCurrency(adminPreviewInr, adminPreviewCurr, formData, { exactDecimals: true })}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-[11px]">
                {['USD', 'CAD', 'GBP', 'EUR', 'AED', 'AUD'].map((code) => (
                  <div key={code} className="bg-white border border-[#EFE4E8] rounded-lg p-2 text-center">
                    <div className="text-[10px] font-bold text-[#776C70]">{code}</div>
                    <div className="font-mono font-bold text-[#30262A]">
                      {formatWorldCurrency(adminPreviewInr, code, formData, { exactDecimals: true })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="md:col-span-3 pt-1">
              <label className="flex items-center space-x-2 cursor-pointer font-bold text-[#30262A]">
                <input
                  type="checkbox"
                  checked={formData.enable_international !== 0}
                  onChange={(e) => handleChange('enable_international', e.target.checked ? 1 : 0)}
                  className="w-4 h-4 accent-[#681C32]"
                />
                <span>Enable International Orders (Worldwide: Canada, USA, UK, UAE, Australia, Europe &amp; more)</span>
              </label>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3.5 bg-[#681C32] hover:bg-[#451222] text-white font-bold rounded-xl text-sm shadow-sm transition-colors cursor-pointer"
        >
          {saving ? 'Saving Settings...' : 'Save & Apply Configuration'}
        </button>
      </form>

      {/* Database Backup & Demo Management */}
      <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-4">
        <h2 className="font-serif font-bold text-base text-[#30262A] border-b pb-2 flex items-center space-x-2">
          <Database className="w-4 h-4 text-[#681C32]" />
          <span>Data Safety, Database Backups & Catalog Readiness</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-[#F8F5F0] rounded-xl border border-[#E9DFE2] space-y-2">
            <h3 className="font-bold text-sm text-[#30262A]">Local Database Backups</h3>
            <p className="text-[#776C70]">
              Download full SQLite database binary or structured JSON tables for accountant records.
            </p>
            <div className="flex space-x-2 pt-2">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="px-3 py-2 bg-[#681C32] text-white rounded-lg font-bold flex items-center space-x-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>SQLite DB Backup</span>
              </button>
              <button
                type="button"
                onClick={handleExportJSON}
                className="px-3 py-2 bg-white border border-[#E9DFE2] text-[#30262A] rounded-lg font-bold flex items-center space-x-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>JSON Export</span>
              </button>
            </div>
          </div>

          <div className="p-4 bg-[#F8F5F0] rounded-xl border border-[#E9DFE2] space-y-2">
            <h3 className="font-bold text-sm text-[#30262A]">Demo Inventory Management</h3>
            <p className="text-[#776C70]">
              Populate authentic sample sarees and kurtis for testing, or safely wipe all demo data before entering real stock.
            </p>
            <div className="flex space-x-2 pt-2">
              <button
                type="button"
                onClick={handleSeedDemo}
                className="px-3 py-2 bg-white border border-[#E9DFE2] text-[#681C32] font-bold rounded-lg flex items-center space-x-1 hover:bg-[#F6EBF0]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Seed Demo Stock</span>
              </button>
              <button
                type="button"
                onClick={handleClearDemo}
                className="px-3 py-2 bg-white border border-red-200 text-[#B42332] font-bold rounded-lg flex items-center space-x-1 hover:bg-red-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Demo Data</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
