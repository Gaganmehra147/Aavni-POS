import React, { useState, useEffect } from 'react';
import { ArrowLeft, ShieldCheck, MapPin, Phone, Mail, MessageCircle } from 'lucide-react';
import { usePageSeo } from './seoMeta';

export const PoliciesPage: React.FC = () => {
  usePageSeo({
    title: 'Showroom Location, Worldwide Shipping & Exchange Policies | AAVNI ETHNICWEAR',
    description:
      'Visit AAVNI ETHNICWEAR at 1673 Sadashiv Niwas, Near Khatushyam Mandir, Gorakhpur Road, Jabalpur or order worldwide with Shiprocket & DHL/FedEx express delivery.',
    canonicalPath: '/policies',
  });
  const [config, setConfig] = useState<any>(null);

  useEffect(() => {
    fetch('/api/storefront/config')
      .then((r) => r.json())
      .then((d) => setConfig(d.config))
      .catch(() => {});
  }, []);

  const brand = config?.brand_name || 'AAVNI ETHNICWEAR';
  const primaryPhone = (config?.phone || '9516332354').replace(/\D/g, '').slice(-10) || '9516332354';
  const wa = (config?.whatsapp_number || '7441114154').replace(/\D/g, '').slice(-10) || '7441114154';
  const address =
    config?.address || '1673, Sadashiv Niwas, Near Khatushyam Mandir, Gorakhpur Road, Jabalpur, Madhya Pradesh - 482001';
  const mapsUrl = config?.google_maps_url || 'https://maps.app.goo.gl/qKH6fthpK8MaMdXZ6';
  const email = config?.email || 'aavni.ethnicwear@gmail.com';

  return (
    <div className="min-h-screen bg-[#F8F5F0] text-[#30262A] font-sans">
      <header className="bg-white border-b border-[#E9DFE2] px-6 h-16 flex items-center justify-between sticky top-0 z-30">
        <a href="/" className="font-serif font-bold text-lg text-[#681C32] tracking-wider flex items-center space-x-2">
          <ArrowLeft className="w-4 h-4" />
          <span>{brand}</span>
        </a>
        <a
          href={`https://wa.me/91${wa}`}
          target="_blank"
          rel="noreferrer"
          className="px-3.5 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5"
        >
          <MessageCircle className="w-4 h-4" />
          <span>WhatsApp Support</span>
        </a>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-10 space-y-6 text-xs sm:text-sm leading-relaxed">
        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-3" id="contact">
          <h1 className="font-serif font-bold text-2xl text-[#681C32] flex items-center gap-2">
            <ShieldCheck className="w-6 h-6" />
            <span>About Us & Contact Information</span>
          </h1>
          <p>
            <strong>{brand}</strong> is a boutique ethnicwear, bridal lehenga, and luxury partywear showroom based in
            Jabalpur, Madhya Pradesh. Every outfit is curated for authentic craftsmanship, fabric quality, and bespoke fitting.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="p-3 bg-[#F8F5F0] rounded-xl border border-[#E9DFE2] flex items-start space-x-2 hover:border-[#681C32] hover:text-[#681C32] transition-colors"
              title="Open Showroom Location in Google Maps"
            >
              <MapPin className="w-4 h-4 text-[#681C32] shrink-0 mt-0.5" />
              <span className="underline">{address}</span>
            </a>
            <div className="p-3 bg-[#F8F5F0] rounded-xl border border-[#E9DFE2] flex items-center space-x-2 font-mono font-bold">
              <Phone className="w-4 h-4 text-[#681C32] shrink-0" />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <a href={`tel:+91${primaryPhone}`} className="hover:text-[#681C32] underline">
                  +91 {primaryPhone}
                </a>
                <span>/</span>
                <a href={`tel:+91${wa}`} className="hover:text-[#681C32] underline">
                  +91 {wa}
                </a>
              </div>
            </div>
            <a
              href={`mailto:${email}`}
              className="p-3 bg-[#F8F5F0] rounded-xl border border-[#E9DFE2] flex items-center space-x-2 hover:border-[#681C32] hover:text-[#681C32] transition-colors"
            >
              <Mail className="w-4 h-4 text-[#681C32] shrink-0" />
              <span className="underline break-all">{email}</span>
            </a>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-2" id="shipping">
          <h2 className="font-serif font-bold text-lg text-[#30262A]">Shipping & Delivery Policy (India & Worldwide)</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#574E52]">
            <li><strong>Ready-to-Ship Domestic Orders (India):</strong> Dispatched within 24–48 business hours via Shiprocket courier partners (Delhivery, BlueDart, DTDC). Estimated delivery: 3–6 business days.</li>
            <li><strong>Custom-Altered / Stitched Orders:</strong> Require 2–5 extra working days for tailoring and quality checks before dispatch.</li>
            <li><strong>International Orders (USA, UK, Canada, UAE, Australia):</strong> Dispatched via insured air express (Shiprocket X / DHL / Aramex). Estimated delivery: 6–10 business days. Any destination country import customs duties, if applicable, are payable by the recipient.</li>
          </ul>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-2" id="returns">
          <h2 className="font-serif font-bold text-lg text-[#30262A]">Return, Exchange & Refund Policy</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#574E52]">
            <li><strong>Exchange Within 7 Days (India):</strong> Domestic ready-size outfits are eligible for size exchange or store credit within 7 days of delivery if unused, unwashed, and with original tags intact.</li>
            <li><strong>Pre-Dispatch Video Verification:</strong> For partywear and bridal couture above ₹5,000, we provide a live WhatsApp Video Call inspection prior to dispatch.</li>
            <li><strong>Custom-Stitched & International Orders:</strong> Custom-tailored pieces and international orders are non-returnable; however, complimentary alteration guidance or store credit applies in case of transit damage (360° parcel opening video required).</li>
            <li><strong>Refund Processing:</strong> Approved refunds (where applicable) are credited back to the original payment method within 5–7 working days.</li>
          </ul>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-2" id="privacy">
          <h2 className="font-serif font-bold text-lg text-[#30262A]">Privacy Policy</h2>
          <p className="text-xs text-[#574E52]">
            We collect only the information needed to fulfill your order, schedule video consultations, and provide courier tracking
            (name, phone number, email, shipping address, and measurements). Online payments are processed securely via encrypted
            Razorpay servers; we never store your card or UPI PIN details.
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-[#E9DFE2] shadow-xs space-y-2" id="terms">
          <h2 className="font-serif font-bold text-lg text-[#30262A]">Terms & Conditions</h2>
          <p className="text-xs text-[#574E52]">
            All prices displayed in INR include applicable Indian taxes for domestic buyers unless stated otherwise. Subtle variations in
            handwork, zari, or photography lighting are inherent characteristics of handcrafted ethnicwear. Token advances paid under
            Partial COD lock the outfit exclusively for your order and are adjusted against the final invoice.
          </p>
        </div>
      </main>
    </div>
  );
};
