import React, { useState, useEffect } from 'react';
import { OnlineInquiry, ProductReview } from '../../types';
import { api } from '../../lib/api';
import { formatINR } from '../../lib/currency';
import {
  MessageCircle,
  Video,
  Store,
  Truck,
  Phone,
  MapPin,
  Calendar,
  RefreshCw,
  ExternalLink,
  Star,
  Mail,
  CheckCircle2,
  EyeOff,
} from 'lucide-react';

interface AdminReviewRow extends ProductReview {
  product_name?: string;
  design_code?: string;
}

interface SubscriberRow {
  id: number;
  contact: string;
  source: string;
  created_at: string;
}

export const OnlineInquiriesScreen: React.FC = () => {
  const [section, setSection] = useState<'leads' | 'reviews' | 'subscribers'>('leads');

  // Leads state
  const [inquiries, setInquiries] = useState<OnlineInquiry[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [newCount, setNewCount] = useState(0);

  // Reviews moderation state
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Newsletter subscribers state
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);

  const fetchInquiries = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ inquiries: OnlineInquiry[]; newCount: number }>(
        `/storefront/inquiries?status=${statusFilter}`
      );
      setInquiries(res.inquiries || []);
      setNewCount(res.newCount || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchReviews = async () => {
    setLoadingReviews(true);
    try {
      const res = await api.get<{ reviews: AdminReviewRow[] }>('/storefront/reviews');
      setReviews(res.reviews || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingReviews(false);
    }
  };

  const fetchSubscribers = async () => {
    setLoadingSubs(true);
    try {
      const res = await api.get<{ subscribers: SubscriberRow[] }>('/storefront/subscribers');
      setSubscribers(res.subscribers || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSubs(false);
    }
  };

  useEffect(() => {
    fetchInquiries();
  }, [statusFilter]);

  useEffect(() => {
    if (section === 'reviews') fetchReviews();
    if (section === 'subscribers') fetchSubscribers();
  }, [section]);

  const updateStatus = async (id: number, status: OnlineInquiry['status']) => {
    try {
      await api.patch(`/storefront/inquiries/${id}`, { status });
      setInquiries((prev) => prev.map((iq) => (iq.id === id ? { ...iq, status } : iq)));
      if (status !== 'NEW') {
        setNewCount((c) => Math.max(0, c - 1));
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update lead status');
    }
  };

  const toggleReviewApproval = async (id: number, currentApproved: number) => {
    const nextVal = currentApproved ? 0 : 1;
    try {
      await api.patch(`/storefront/reviews/${id}`, { is_approved: Boolean(nextVal) });
      setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, is_approved: nextVal } : r)));
    } catch (err: any) {
      alert(err.message || 'Failed to update review visibility');
    }
  };

  const getWhatsAppReplyUrl = (iq: OnlineInquiry) => {
    const phone = iq.customer_phone.startsWith('91') ? iq.customer_phone : `91${iq.customer_phone}`;
    const itemText = iq.product_name
      ? `regarding "${iq.product_name}" (${iq.design_code || ''}${iq.selected_size ? `, Size: ${iq.selected_size}` : ''})`
      : 'regarding our Partywear & Bridal Collection';
    const msg = `Namaste ${iq.customer_name} ji! Thank you for contacting AAVNI ETHNICWEAR, Jabalpur ${itemText}. Would you like to join a quick WhatsApp Video Call to see the outfit live?`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  const typeBadge = (type: OnlineInquiry['inquiry_type']) => {
    if (type === 'VIDEO_CALL') {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
          <Video className="w-3 h-3" />
          <span>Video Call</span>
        </span>
      );
    }
    if (type === 'SHOWROOM_VISIT') {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
          <Store className="w-3 h-3" />
          <span>Showroom Visit</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
        <Truck className="w-3 h-3" />
        <span>Home Delivery</span>
      </span>
    );
  };

  return (
    <div className="p-6 space-y-6 bg-[#F8F5F0] min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif font-bold text-2xl text-[#30262A] tracking-wide flex items-center gap-2">
            <span>Online Store Engagement &amp; Moderation</span>
            {newCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#681C32] text-white text-xs font-sans font-bold">
                {newCount} New Leads
              </span>
            )}
          </h1>
          <p className="text-xs text-[#776C70]">
            Manage video call inquiries, customer product reviews, and Inner Circle newsletter subscribers.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 bg-white border border-[#E9DFE2] hover:border-[#681C32] text-[#681C32] rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-xs"
          >
            <span>Open Customer Website</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => {
              if (section === 'leads') fetchInquiries();
              else if (section === 'reviews') fetchReviews();
              else fetchSubscribers();
            }}
            className="px-3.5 py-2 bg-[#681C32] hover:bg-[#451222] text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-xs cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Sub-Section Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-[#E9DFE2] pb-3">
        <button
          type="button"
          onClick={() => setSection('leads')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
            section === 'leads'
              ? 'bg-[#681C32] text-white'
              : 'bg-white text-[#776C70] border border-[#E9DFE2] hover:text-[#30262A]'
          }`}
        >
          <Video className="w-3.5 h-3.5" />
          <span>Leads &amp; Video Calls</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('reviews')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
            section === 'reviews'
              ? 'bg-[#681C32] text-white'
              : 'bg-white text-[#776C70] border border-[#E9DFE2] hover:text-[#30262A]'
          }`}
        >
          <Star className="w-3.5 h-3.5" />
          <span>Product Reviews</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('subscribers')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
            section === 'subscribers'
              ? 'bg-[#681C32] text-white'
              : 'bg-white text-[#776C70] border border-[#E9DFE2] hover:text-[#30262A]'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Newsletter Subscribers</span>
        </button>
      </div>

      {section === 'leads' && (
        <>
          <div className="flex flex-wrap gap-2">
            {['ALL', 'NEW', 'CONTACTED', 'CONVERTED', 'CLOSED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#681C32] text-white border-[#681C32]'
                    : 'bg-white text-[#776C70] border-[#E9DFE2] hover:text-[#30262A]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-xs font-semibold text-[#776C70]">
                Loading online customer inquiries...
              </div>
            ) : inquiries.length === 0 ? (
              <div className="p-12 text-center text-xs text-[#776C70]">
                No inquiries found for this filter yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E9DFE2]">
                {inquiries.map((iq) => (
                  <div key={iq.id} className="p-4 hover:bg-[#FDFBFA] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#30262A]">{iq.customer_name}</span>
                        {typeBadge(iq.inquiry_type)}
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            iq.status === 'NEW'
                              ? 'bg-red-50 text-[#B42332] border border-red-200'
                              : iq.status === 'CONVERTED'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : iq.status === 'CONTACTED'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {iq.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#776C70]">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-[#30262A]">
                          <Phone className="w-3.5 h-3.5 text-[#681C32]" />
                          {iq.customer_phone}
                        </span>
                        {iq.city && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#681C32]" />
                            {iq.city}
                          </span>
                        )}
                        {iq.preferred_date && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#681C32]" />
                            Preferred: {iq.preferred_date}
                          </span>
                        )}
                        <span className="font-mono text-[11px]">
                          {new Date(iq.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                      </div>

                      {iq.product_name && (
                        <div className="text-xs bg-[#F8F5F0] px-3 py-1.5 rounded-lg border border-[#E9DFE2] inline-flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#681C32]">{iq.product_name}</span>
                          {iq.design_code && <span className="font-mono text-[11px] text-[#776C70]">({iq.design_code})</span>}
                          {iq.selected_size && <span className="text-[11px] font-semibold">Size: {iq.selected_size}</span>}
                          {iq.price ? <span className="font-mono font-bold text-[#30262A]">{formatINR(iq.price)}</span> : null}
                        </div>
                      )}

                      {iq.notes && <div className="text-[11px] text-[#776C70] italic">Note: &ldquo;{iq.notes}&rdquo;</div>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={getWhatsAppReplyUrl(iq)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-xs transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>WhatsApp Reply</span>
                      </a>

                      <select
                        value={iq.status}
                        onChange={(e) => updateStatus(iq.id, e.target.value as OnlineInquiry['status'])}
                        className="px-3 py-2 bg-[#F8F5F0] border border-[#E9DFE2] rounded-xl text-xs font-bold text-[#30262A] cursor-pointer"
                      >
                        <option value="NEW">NEW</option>
                        <option value="CONTACTED">CONTACTED</option>
                        <option value="CONVERTED">CONVERTED (Billed)</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {section === 'reviews' && (
        <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
          {loadingReviews ? (
            <div className="p-12 text-center text-xs font-semibold text-[#776C70]">Loading customer reviews...</div>
          ) : reviews.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#776C70]">No customer product reviews yet.</div>
          ) : (
            <div className="divide-y divide-[#E9DFE2]">
              {reviews.map((rev) => (
                <div key={rev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#30262A]">{rev.reviewer_name}</span>
                      {rev.reviewer_city && <span className="text-xs text-[#776C70]">({rev.reviewer_city})</span>}
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-xs font-bold">
                        {rev.rating}★
                      </span>
                      {rev.product_name && (
                        <span className="text-xs font-semibold text-[#681C32]">
                          {rev.product_name} ({rev.design_code})
                        </span>
                      )}
                    </div>
                    {rev.title && <p className="text-xs font-bold text-[#30262A]">{rev.title}</p>}
                    <p className="text-xs text-[#776C70]">{rev.comment}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleReviewApproval(rev.id, rev.is_approved)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      rev.is_approved
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                        : 'bg-stone-100 text-stone-600 border border-stone-200 hover:bg-stone-200'
                    }`}
                  >
                    {rev.is_approved ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Published (Click to Hide)</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hidden (Click to Publish)</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'subscribers' && (
        <div className="bg-white rounded-2xl border border-[#E9DFE2] shadow-xs overflow-hidden">
          {loadingSubs ? (
            <div className="p-12 text-center text-xs font-semibold text-[#776C70]">Loading subscribers...</div>
          ) : subscribers.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#776C70]">No newsletter subscribers yet.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F5F0] text-[#776C70] uppercase">
                <tr>
                  <th className="py-3 px-4">Email / WhatsApp</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Joined On</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DFE2]">
                {subscribers.map((sub) => (
                  <tr key={sub.id} className="hover:bg-[#FDFBFA]">
                    <td className="py-3 px-4 font-bold text-[#30262A]">{sub.contact}</td>
                    <td className="py-3 px-4 uppercase text-[#681C32] font-semibold">{sub.source || 'footer'}</td>
                    <td className="py-3 px-4 font-mono text-[#776C70]">
                      {new Date(sub.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
};
