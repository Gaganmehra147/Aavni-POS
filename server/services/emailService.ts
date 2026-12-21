import nodemailer, { type Transporter } from 'nodemailer';
import { queryAll, queryOne } from '../db';

let cachedTransporter: Transporter | null = null;
let cachedCredKey = '';

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT) || 465;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const fromName = (process.env.SMTP_FROM_NAME || 'AAVNI ETHNICWEAR').trim();
  const baseUrl = (process.env.APP_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
  return { host, port, user, pass, fromName, baseUrl };
}

function getTransporter(): { transporter: Transporter; from: string; user: string; baseUrl: string } | null {
  const cfg = getSmtpConfig();
  if (!cfg.user || !cfg.pass) {
    return null;
  }
  const credKey = `${cfg.host}:${cfg.port}:${cfg.user}:${cfg.pass}`;
  if (!cachedTransporter || cachedCredKey !== credKey) {
    cachedTransporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: { user: cfg.user, pass: cfg.pass }
    });
    cachedCredKey = credKey;
  }
  return {
    transporter: cachedTransporter,
    from: `"${cfg.fromName}" <${cfg.user}>`,
    user: cfg.user,
    baseUrl: cfg.baseUrl
  };
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInrSimple(amount: number): string {
  return `₹${Math.round(Number(amount) || 0).toLocaleString('en-IN')}`;
}

function wrapAavniEmailLayout(opts: {
  eyebrow: string;
  headline: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  brandName?: string;
  tagline?: string;
  primaryPhone?: string;
  whatsapp?: string;
  email?: string;
}): string {
  const brand = opts.brandName || 'AAVNI';
  const tagline = opts.tagline || 'ETHNIC WEAR FOR EVERY YOU';
  const phone1 = opts.primaryPhone || '9516332354';
  const phone2 = opts.whatsapp || '7441114154';
  const mail = opts.email || 'aavni.ethnicwear@gmail.com';

  return `<!doctype html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background-color:#FCF9F6;font-family:Arial,Helvetica,sans-serif;color:#2D2D2D;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FCF9F6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #EFE4E8;box-shadow:0 6px 24px rgba(104,28,50,0.06);">
          <tr>
            <td align="center" style="background:linear-gradient(135deg,#2D2D2D,#681C32);padding:28px 24px;color:#FFFFFF;">
              <div style="font-family:Georgia,serif;font-size:28px;font-weight:bold;letter-spacing:5px;color:#FFFFFF;">${escapeHtml(brand.toUpperCase())}.</div>
              <div style="font-size:10px;letter-spacing:3px;text-transform:uppercase;color:#F5D77F;margin-top:6px;">${escapeHtml(tagline)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px;">
              <div style="font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#D14175;margin-bottom:8px;">${escapeHtml(opts.eyebrow)}</div>
              <h1 style="font-family:Georgia,serif;font-size:24px;line-height:1.3;margin:0 0 18px 0;color:#2D2D2D;">${escapeHtml(opts.headline)}</h1>
              <div style="font-size:14px;line-height:1.7;color:#4A4246;">
                ${opts.bodyHtml}
              </div>
              <div style="margin:26px 0 8px 0;text-align:center;">
                <a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;padding:13px 28px;background-color:#D14175;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;border-radius:999px;">
                  ${escapeHtml(opts.ctaLabel)}
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#FFF5F7;padding:20px 26px;border-top:1px solid #F2DCE4;text-align:center;font-size:12px;color:#5C4F53;">
              <div style="font-weight:bold;color:#2D2D2D;margin-bottom:6px;">Need Personal Styling or Live Video Call Trial?</div>
              <div>
                Call: <a href="tel:+91${escapeHtml(phone1)}" style="color:#D14175;font-weight:bold;">+91 ${escapeHtml(phone1)}</a> /
                <a href="tel:+91${escapeHtml(phone2)}" style="color:#D14175;font-weight:bold;">+91 ${escapeHtml(phone2)}</a>
              </div>
              <div style="margin-top:4px;">
                WhatsApp: <a href="https://wa.me/91${escapeHtml(phone2)}" style="color:#15803D;font-weight:bold;">Chat on +91 ${escapeHtml(phone2)}</a> •
                Email: <a href="mailto:${escapeHtml(mail)}" style="color:#681C32;">${escapeHtml(mail)}</a>
              </div>
              <div style="margin-top:8px;font-size:11px;color:#8E7E83;">
                Aavni Ethnicwear Studio • Gorakhpur, Jabalpur, MP • Pan-India &amp; Worldwide Delivery
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function loadStoreContact() {
  try {
    const s = await queryOne<any>('SELECT brand_name, tagline, phone, whatsapp_number, email FROM store_settings WHERE id = 1');
    return {
      brandName: s?.brand_name || 'AAVNI',
      tagline: s?.tagline || 'ETHNIC WEAR FOR EVERY YOU',
      primaryPhone: (s?.phone || '9516332354').replace(/\D/g, '').slice(-10) || '9516332354',
      whatsapp: (s?.whatsapp_number || '7441114154').replace(/\D/g, '').slice(-10) || '7441114154',
      email: s?.email || 'aavni.ethnicwear@gmail.com'
    };
  } catch {
    return {
      brandName: 'AAVNI',
      tagline: 'ETHNIC WEAR FOR EVERY YOU',
      primaryPhone: '9516332354',
      whatsapp: '7441114154',
      email: 'aavni.ethnicwear@gmail.com'
    };
  }
}

export async function sendWelcomeEmail(params: { to: string; name?: string | null; phone?: string | null }) {
  const recipient = (params.to || '').trim();
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return { sent: false, reason: 'Invalid or missing recipient email' };
  }

  const mailer = getTransporter();
  if (!mailer) {
    return { sent: false, reason: 'SMTP credentials not configured' };
  }

  try {
    const store = await loadStoreContact();
    const guestName = (params.name || 'Valued Patron').trim();

    const bodyHtml = `
      <p>Namaste <strong>${escapeHtml(guestName)}</strong> ji,</p>
      <p>Warmest welcome to the <strong>Aavni Family</strong>! We are delighted to have you with us at <strong>${escapeHtml(
        store.brandName
      )}</strong> — your destination for handcrafted Bridal Lehengas, Designer Anarkalis, Partywear Gowns, Kaftaans, Co-ord Sets &amp; Heritage Sarees.</p>
      <div style="background:#FFF5F7;border:1px solid #F2DCE4;border-radius:12px;padding:14px 16px;margin:16px 0;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#D14175;font-weight:bold;">Your Exclusive Welcome Privilege</div>
        <div style="font-size:15px;color:#2D2D2D;font-weight:bold;margin-top:4px;">Use Code <span style="background:#2D2D2D;color:#FFFFFF;padding:2px 8px;border-radius:4px;font-family:monospace;">AAVNI500</span> for ₹500 OFF on Prepaid Orders above ₹5,000</div>
      </div>
      <p>With your Aavni Account (${escapeHtml(params.phone || '')}), you can:</p>
      <ul style="padding-left:18px;margin:8px 0;">
        <li>Save your favorite couture pieces to your Wishlist</li>
        <li>Store custom tailoring measurements (Bust, Waist, Hip, Length)</li>
        <li>Book live WhatsApp Video Call trials directly with our studio stylists</li>
        <li>Track your domestic &amp; international shipments in real time</li>
      </ul>
    `;

    const html = wrapAavniEmailLayout({
      eyebrow: 'Welcome to the Aavni Family',
      headline: `We're Thrilled You're Here, ${guestName}!`,
      bodyHtml,
      ctaLabel: 'Explore New Couture',
      ctaUrl: `${mailer.baseUrl}/shop`,
      ...store
    });

    await mailer.transporter.sendMail({
      from: mailer.from,
      replyTo: store.email,
      to: recipient,
      subject: `Welcome to the Aavni Family ✨ | Ethnic Wear For Every You`,
      html
    });

    console.log(`[EmailService] Sent WELCOME email to ${recipient}`);
    return { sent: true };
  } catch (err: any) {
    console.error('Failed to send welcome email:', err?.message || err);
    return { sent: false, reason: err?.message || 'Send failed' };
  }
}

export type OrderEmailStage = 'CONFIRMED' | 'PACKED' | 'SHIPPED' | 'DELIVERED';

const ORDER_STAGE_META: Record<
  OrderEmailStage,
  { eyebrow: string; subjectPrefix: string; headline: string; intro: string; ctaLabel: string }
> = {
  CONFIRMED: {
    eyebrow: 'Order Confirmation',
    subjectPrefix: 'Order Confirmed ✅',
    headline: 'Thank You! Your Couture Order Is Confirmed',
    intro:
      'We have received your order and our studio team has reserved your outfit. Our artisans & quality specialists are preparing it with utmost care.',
    ctaLabel: 'View Order Status'
  },
  PACKED: {
    eyebrow: 'Quality Checked & Packed',
    subjectPrefix: 'Your Order Is Packed ✨',
    headline: 'Finishing Complete — Packed & Ready For Dispatch',
    intro:
      'Exciting news! Your outfit has passed our embroidery & finishing inspection, and has been carefully packed in Aavni signature packaging ready for courier handover.',
    ctaLabel: 'Track Your Parcel'
  },
  SHIPPED: {
    eyebrow: 'Order Dispatched',
    subjectPrefix: 'Your Order Is On The Way ✈️',
    headline: 'Your Aavni Couture Has Been Shipped!',
    intro:
      'Your parcel has left our Jabalpur studio and is on its way to you. You can track live transit updates using the shipment details below.',
    ctaLabel: 'Track Live Shipment'
  },
  DELIVERED: {
    eyebrow: 'Delivered With Love',
    subjectPrefix: 'Order Delivered 💖',
    headline: 'Your Aavni Creation Has Arrived!',
    intro:
      'Your package has been marked delivered! We hope you adore wearing it. Share a quick review or message our stylist if you need any fit tips.',
    ctaLabel: 'Share Your Review'
  }
};

export async function sendOrderLifecycleEmail(
  order: any,
  stage: OrderEmailStage,
  items: any[] = []
): Promise<{ sent: boolean; reason?: string }> {
  let recipient = (order?.customer_email || '').trim();
  if (!recipient && order?.customer_id) {
    const cust = await queryOne<{ email?: string }>('SELECT email FROM customers WHERE id = ?', [order.customer_id]);
    recipient = (cust?.email || '').trim();
  }
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return { sent: false, reason: 'No valid customer email on order' };
  }

  const mailer = getTransporter();
  if (!mailer) {
    return { sent: false, reason: 'SMTP credentials not configured' };
  }

  const meta = ORDER_STAGE_META[stage];
  if (!meta) return { sent: false, reason: 'Unsupported email stage' };

  try {
    const store = await loadStoreContact();
    const orderNo = order.order_number || `#${order.id}`;

    const itemsRows =
      items.length > 0
        ? `
      <table width="100%" cellspacing="0" cellpadding="8" style="border-collapse:collapse;margin:16px 0;font-size:13px;border:1px solid #EFE4E8;border-radius:8px;">
        <thead>
          <tr style="background:#FFF5F7;text-align:left;color:#681C32;font-size:11px;text-transform:uppercase;">
            <th>Piece</th>
            <th>Size</th>
            <th align="center">Qty</th>
            <th align="right">Total</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map(
              (it) => `
            <tr style="border-top:1px solid #F3EAEF;">
              <td><strong>${escapeHtml(it.product_name || 'Couture Piece')}</strong><br/><span style="font-size:11px;color:#8E7E83;">${escapeHtml(it.design_code || '')}</span></td>
              <td>${escapeHtml(it.size || 'M')}</td>
              <td align="center">${Number(it.quantity) || 1}</td>
              <td align="right">${formatInrSimple(Number(it.line_total_inr) || Number(it.unit_price_inr) * (Number(it.quantity) || 1))}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`
        : '';

    const trackingHtml =
      stage === 'SHIPPED' && (order.awb_code || order.courier_name || order.tracking_url)
        ? `
      <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;padding:12px 14px;margin:14px 0;font-size:13px;">
        <div style="font-weight:bold;color:#065F46;margin-bottom:4px;">Shipment &amp; Tracking Details</div>
        ${order.courier_name ? `<div>Courier Partner: <strong>${escapeHtml(order.courier_name)}</strong></div>` : ''}
        ${order.awb_code ? `<div>AWB / Tracking No.: <strong style="font-family:monospace;">${escapeHtml(order.awb_code)}</strong></div>` : ''}
      </div>`
        : '';

    const trackUrl =
      stage === 'SHIPPED' && order.tracking_url
        ? String(order.tracking_url)
        : `${mailer.baseUrl}/track-order?order=${encodeURIComponent(orderNo)}`;

    const bodyHtml = `
      <p>Namaste <strong>${escapeHtml(order.customer_name || 'Patron')}</strong> ji,</p>
      <p>${meta.intro}</p>
      <div style="background:#FCF9F6;border:1px solid #EFE4E8;border-radius:10px;padding:12px 14px;margin:14px 0;font-size:13px;">
        <div>Order Reference: <strong style="color:#681C32;font-family:monospace;">${escapeHtml(orderNo)}</strong></div>
        <div>Order Total: <strong>${formatInrSimple(Number(order.grand_total_inr) || 0)}</strong> (${escapeHtml(order.payment_method || 'PREPAID')} — ${escapeHtml(order.payment_status || '')})</div>
        <div>Delivering To: ${escapeHtml(order.city || '')}${order.country ? `, ${escapeHtml(order.country)}` : ''}</div>
      </div>
      ${trackingHtml}
      ${itemsRows}
    `;

    const html = wrapAavniEmailLayout({
      eyebrow: `${meta.eyebrow} • ${orderNo}`,
      headline: meta.headline,
      bodyHtml,
      ctaLabel: meta.ctaLabel,
      ctaUrl: trackUrl,
      ...store
    });

    await mailer.transporter.sendMail({
      from: mailer.from,
      replyTo: store.email,
      to: recipient,
      subject: `${meta.subjectPrefix} ${orderNo} | AAVNI ETHNICWEAR`,
      html
    });

    console.log(`[EmailService] Sent ${stage} email for ${orderNo} to ${recipient}`);
    return { sent: true };
  } catch (err: any) {
    console.error(`Failed to send ${stage} order email:`, err?.message || err);
    return { sent: false, reason: err?.message || 'Send failed' };
  }
}

export async function sendOrderEmailById(
  orderId: number,
  stage: OrderEmailStage
): Promise<{ sent: boolean; reason?: string }> {
  try {
    const order = await queryOne<any>('SELECT * FROM online_orders WHERE id = ?', [orderId]);
    if (!order) return { sent: false, reason: 'Order not found' };
    const items = await queryAll<any>('SELECT * FROM online_order_items WHERE order_id = ? ORDER BY id ASC', [orderId]);
    return sendOrderLifecycleEmail(order, stage, items);
  } catch (err: any) {
    console.error(`Failed to send ${stage} email for order ${orderId}:`, err?.message || err);
    return { sent: false, reason: err?.message || 'Lookup failed' };
  }
}
