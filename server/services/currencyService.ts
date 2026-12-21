import { queryOne, run } from '../db';

/**
 * Fallback exchange rates expressed as INR per 1 unit of foreign currency
 * (e.g. USD: 84 means 1 USD = ₹84 INR).
 * Synced live with open.er-api.com/v6/latest/INR and cached in store_settings.
 */
export const WORLD_CURRENCY_FALLBACK_RATES: Record<string, number> = {
  INR: 1,
  USD: 84.5,
  CAD: 61.5,
  GBP: 107.0,
  EUR: 91.5,
  AED: 23.0,
  AUD: 54.5,
  SGD: 63.0,
  SAR: 22.5,
  QAR: 23.2,
  KWD: 275.0,
  OMR: 219.5,
  BHD: 224.0,
  MYR: 19.2,
  THB: 2.48,
  JPY: 0.56,
  CHF: 95.5,
  NZD: 50.0,
  ZAR: 4.65,
  HKD: 10.85,
  SEK: 7.95,
  NOK: 7.85,
  DKK: 12.25,
  CNY: 11.7,
  KRW: 0.061,
  IDR: 0.0053,
  PHP: 1.46,
  VND: 0.0033,
  BDT: 0.70,
  LKR: 0.285,
  NPR: 0.625,
  PKR: 0.303,
  TRY: 2.45,
  BRL: 14.5,
  MXN: 4.2,
  PLN: 21.2,
  CZK: 3.62,
  HUF: 0.225,
  RON: 18.4,
  BGN: 46.8,
  RSD: 0.78,
  UAH: 2.04,
  RUB: 0.86,
  ILS: 22.9,
  EGP: 1.71,
  MAD: 8.5,
  TND: 27.0,
  JOD: 119.0,
  NGN: 0.053,
  KES: 0.655,
  GHS: 5.4,
  TZS: 0.032,
  UGX: 0.023,
  RWF: 0.062,
  ETB: 0.68,
  MUR: 1.82,
  SCR: 6.1,
  MVR: 5.48,
  BWP: 6.2,
  NAD: 4.65,
  ZMW: 3.15,
  MWK: 0.048,
  MZN: 1.32,
  AOA: 0.092,
  DZD: 0.63,
  LYD: 17.4,
  XOF: 0.139,
  XAF: 0.139,
  XPF: 0.766,
  XCD: 31.3,
  FJD: 37.5,
  PGK: 21.3,
  WST: 30.6,
  TOP: 35.6,
  VUV: 0.705,
  SBD: 9.95,
  TWD: 2.62,
  MOP: 10.55,
  BND: 63.0,
  KHR: 0.021,
  LAK: 0.0038,
  MMK: 0.040,
  MNT: 0.0245,
  KZT: 0.168,
  UZS: 0.0066,
  AZN: 49.7,
  GEL: 30.9,
  AMD: 0.215,
  MDL: 4.65,
  ALL: 0.915,
  MKD: 1.48,
  BAM: 46.8,
  ISK: 0.612,
  BYN: 25.8,
  KGS: 0.98,
  TJS: 7.9,
  AFN: 1.2,
  IQD: 0.0645,
  LBP: 0.00094,
  CLP: 0.088,
  COP: 0.020,
  PEN: 22.5,
  ARS: 0.084,
  UYU: 2.02,
  BOB: 12.2,
  PYG: 0.011,
  CRC: 0.165,
  PAB: 84.5,
  GTQ: 10.95,
  HNL: 3.35,
  NIO: 2.3,
  DOP: 1.4,
  JMD: 0.54,
  TTD: 12.45,
  BSD: 84.5,
  BBD: 42.25,
  BMD: 84.5,
  BZD: 42.0,
  KYD: 101.5,
  AWG: 47.2,
  ANG: 47.2,
  SRD: 2.4,
  GYD: 0.404,
  HTG: 0.64,
  GMD: 1.2,
  GNF: 0.0098,
  LRD: 0.44,
  CVE: 0.83,
  KMF: 0.186,
  DJF: 0.475,
  MGA: 0.0185,
  BIF: 0.029,
  SLL: 0.0037
};

export const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF',
  'CLP',
  'DJF',
  'GNF',
  'ISK',
  'JPY',
  'KMF',
  'KRW',
  'MGA',
  'PYG',
  'RWF',
  'UGX',
  'VND',
  'VUV',
  'XAF',
  'XOF',
  'XPF'
]);

export const THREE_DECIMAL_CURRENCIES = new Set([
  'BHD',
  'IQD',
  'JOD',
  'KWD',
  'LYD',
  'OMR',
  'TND'
]);

export function getCurrencyDecimals(currencyCode: string): 0 | 2 | 3 {
  const code = String(currencyCode || 'INR').toUpperCase();
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0;
  if (THREE_DECIMAL_CURRENCIES.has(code)) return 3;
  return 2;
}

export function isValidCurrencyCode(code: string): boolean {
  return /^[A-Z]{3}$/.test(code) && Boolean(WORLD_CURRENCY_FALLBACK_RATES[code]);
}

let inMemoryRatesCache: { rates: Record<string, number>; updatedAt: string | null; checkedAtMs: number } | null =
  null;

export function buildEffectiveRates(settings: any): {
  rates: Record<string, number>;
  updatedAt: string | null;
} {
  const rates: Record<string, number> = { ...WORLD_CURRENCY_FALLBACK_RATES };

  if (settings?.exchange_rates_json) {
    try {
      const parsed =
        typeof settings.exchange_rates_json === 'string'
          ? JSON.parse(settings.exchange_rates_json)
          : settings.exchange_rates_json;
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          const num = Number(v);
          if (/^[A-Z]{3}$/.test(k) && Number.isFinite(num) && num > 0) {
            rates[k] = num;
          }
        }
      }
    } catch {
      // ignore malformed cached JSON
    }
  }

  // Explicit Admin rate settings override fallback/live for key primary currencies if valid
  if (Number(settings?.usd_rate) > 0) rates.USD = Number(settings.usd_rate);
  if (Number(settings?.cad_rate) > 0) rates.CAD = Number(settings.cad_rate);
  if (Number(settings?.gbp_rate) > 0) rates.GBP = Number(settings.gbp_rate);
  if (Number(settings?.eur_rate) > 0) rates.EUR = Number(settings.eur_rate);
  if (Number(settings?.aed_rate) > 0) rates.AED = Number(settings.aed_rate);
  rates.INR = 1;

  return {
    rates,
    updatedAt: settings?.exchange_rates_updated_at || null
  };
}

export async function syncLiveExchangeRates(force = false): Promise<{
  synced: boolean;
  rates: Record<string, number>;
  updatedAt: string | null;
  currencyCount: number;
  source: string;
}> {
  const settings = await queryOne<any>('SELECT * FROM store_settings WHERE id = 1');
  const existing = buildEffectiveRates(settings);
  const nowMs = Date.now();
  const twelveHoursMs = 12 * 3600 * 1000;

  if (!force && inMemoryRatesCache && nowMs - inMemoryRatesCache.checkedAtMs < twelveHoursMs) {
    return {
      synced: false,
      rates: { ...existing.rates, ...inMemoryRatesCache.rates, INR: 1 },
      updatedAt: inMemoryRatesCache.updatedAt || existing.updatedAt,
      currencyCount: Object.keys(existing.rates).length,
      source: 'cache'
    };
  }

  if (!force && settings?.exchange_rates_updated_at) {
    const dbAge = nowMs - new Date(settings.exchange_rates_updated_at).getTime();
    if (Number.isFinite(dbAge) && dbAge >= 0 && dbAge < twelveHoursMs) {
      inMemoryRatesCache = {
        rates: existing.rates,
        updatedAt: settings.exchange_rates_updated_at,
        checkedAtMs: nowMs
      };
      return {
        synced: false,
        rates: existing.rates,
        updatedAt: settings.exchange_rates_updated_at,
        currencyCount: Object.keys(existing.rates).length,
        source: 'database'
      };
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://open.er-api.com/v6/latest/INR', { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as any;
    const apiRates = json?.rates;
    if (!apiRates || typeof apiRates !== 'object') {
      throw new Error('Invalid exchange rate response');
    }

    const merged: Record<string, number> = { ...WORLD_CURRENCY_FALLBACK_RATES };
    for (const [code, inrToForeign] of Object.entries(apiRates)) {
      const r = Number(inrToForeign);
      if (/^[A-Z]{3}$/.test(code) && Number.isFinite(r) && r > 0) {
        merged[code] = code === 'INR' ? 1 : Number((1 / r).toFixed(6));
      }
    }

    const updatedAt = new Date().toISOString();
    await run(
      `UPDATE store_settings SET
        exchange_rates_json = ?,
        exchange_rates_updated_at = ?,
        usd_rate = COALESCE(NULLIF(?, 0), usd_rate),
        cad_rate = COALESCE(NULLIF(?, 0), cad_rate),
        gbp_rate = COALESCE(NULLIF(?, 0), gbp_rate),
        eur_rate = COALESCE(NULLIF(?, 0), eur_rate),
        aed_rate = COALESCE(NULLIF(?, 0), aed_rate)
       WHERE id = 1`,
      [
        JSON.stringify(merged),
        updatedAt,
        Number(merged.USD.toFixed(2)),
        Number(merged.CAD.toFixed(2)),
        Number(merged.GBP.toFixed(2)),
        Number(merged.EUR.toFixed(2)),
        Number(merged.AED.toFixed(2))
      ]
    );

    inMemoryRatesCache = { rates: merged, updatedAt, checkedAtMs: nowMs };
    return {
      synced: true,
      rates: merged,
      updatedAt,
      currencyCount: Object.keys(merged).length,
      source: 'open.er-api.com'
    };
  } catch {
    inMemoryRatesCache = { rates: existing.rates, updatedAt: existing.updatedAt, checkedAtMs: nowMs };
    return {
      synced: false,
      rates: existing.rates,
      updatedAt: existing.updatedAt,
      currencyCount: Object.keys(existing.rates).length,
      source: 'fallback'
    };
  }
}

export function convertInrToMinorUnit(
  amountInr: number,
  currencyCode: string,
  rates: Record<string, number>
): number {
  const code = String(currencyCode || 'INR').toUpperCase();
  const rate = code === 'INR' ? 1 : Number(rates[code]) || WORLD_CURRENCY_FALLBACK_RATES[code] || 1;
  const decimals = getCurrencyDecimals(code);
  const foreignAmount = Math.max(0.01, Number(amountInr) / rate);

  if (decimals === 0) {
    return Math.max(1, Math.round(foreignAmount));
  }
  if (decimals === 3) {
    // Razorpay requires 3-decimal currencies (KWD, BHD, OMR, etc.) to end in 0
    return Math.max(100, Math.round(foreignAmount * 100) * 10);
  }
  return Math.max(100, Math.round(foreignAmount * 100));
}
