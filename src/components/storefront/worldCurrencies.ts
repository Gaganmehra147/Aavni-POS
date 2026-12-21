import type { StoreSettings } from '../../types';

export interface WorldCurrencyInfo {
  code: string;
  name: string;
  country: string;
  symbol: string;
  flag: string;
  fallbackRateInr: number; // ₹ INR per 1 unit of this currency
  decimals: 0 | 2 | 3;
  popular?: boolean;
}

export const WORLD_CURRENCIES: WorldCurrencyInfo[] = [
  // Popular Global & NRI Markets
  { code: 'INR', name: 'Indian Rupee', country: 'India', symbol: '₹', flag: '🇮🇳', fallbackRateInr: 1, decimals: 2, popular: true },
  { code: 'USD', name: 'US Dollar', country: 'United States', symbol: '$', flag: '🇺🇸', fallbackRateInr: 84.5, decimals: 2, popular: true },
  { code: 'CAD', name: 'Canadian Dollar', country: 'Canada', symbol: 'CA$', flag: '🇨🇦', fallbackRateInr: 61.5, decimals: 2, popular: true },
  { code: 'GBP', name: 'British Pound', country: 'United Kingdom', symbol: '£', flag: '🇬🇧', fallbackRateInr: 107.0, decimals: 2, popular: true },
  { code: 'EUR', name: 'Euro', country: 'Europe (EU)', symbol: '€', flag: '🇪🇺', fallbackRateInr: 91.5, decimals: 2, popular: true },
  { code: 'AED', name: 'UAE Dirham', country: 'United Arab Emirates', symbol: 'AED ', flag: '🇦🇪', fallbackRateInr: 23.0, decimals: 2, popular: true },
  { code: 'AUD', name: 'Australian Dollar', country: 'Australia', symbol: 'A$', flag: '🇦🇺', fallbackRateInr: 54.5, decimals: 2, popular: true },
  { code: 'SGD', name: 'Singapore Dollar', country: 'Singapore', symbol: 'S$', flag: '🇸🇬', fallbackRateInr: 63.0, decimals: 2, popular: true },
  { code: 'SAR', name: 'Saudi Riyal', country: 'Saudi Arabia', symbol: 'SAR ', flag: '🇸🇦', fallbackRateInr: 22.5, decimals: 2, popular: true },
  { code: 'QAR', name: 'Qatari Riyal', country: 'Qatar', symbol: 'QAR ', flag: '🇶🇦', fallbackRateInr: 23.2, decimals: 2, popular: true },
  { code: 'KWD', name: 'Kuwaiti Dinar', country: 'Kuwait', symbol: 'KD ', flag: '🇰🇼', fallbackRateInr: 275.0, decimals: 3, popular: true },
  { code: 'OMR', name: 'Omani Rial', country: 'Oman', symbol: 'OMR ', flag: '🇴🇲', fallbackRateInr: 219.5, decimals: 3, popular: true },
  { code: 'BHD', name: 'Bahraini Dinar', country: 'Bahrain', symbol: 'BD ', flag: '🇧🇭', fallbackRateInr: 224.0, decimals: 3, popular: true },
  { code: 'MYR', name: 'Malaysian Ringgit', country: 'Malaysia', symbol: 'RM ', flag: '🇲🇾', fallbackRateInr: 19.2, decimals: 2, popular: true },
  { code: 'NZD', name: 'New Zealand Dollar', country: 'New Zealand', symbol: 'NZ$', flag: '🇳🇿', fallbackRateInr: 50.0, decimals: 2, popular: true },
  { code: 'CHF', name: 'Swiss Franc', country: 'Switzerland', symbol: 'CHF ', flag: '🇨🇭', fallbackRateInr: 95.5, decimals: 2, popular: true },
  { code: 'JPY', name: 'Japanese Yen', country: 'Japan', symbol: '¥', flag: '🇯🇵', fallbackRateInr: 0.56, decimals: 0, popular: true },

  // All Other World Currencies (Alphabetical by Code)
  { code: 'AFN', name: 'Afghan Afghani', country: 'Afghanistan', symbol: '؋', flag: '🇦🇫', fallbackRateInr: 1.2, decimals: 2 },
  { code: 'ALL', name: 'Albanian Lek', country: 'Albania', symbol: 'L ', flag: '🇦🇱', fallbackRateInr: 0.915, decimals: 2 },
  { code: 'AMD', name: 'Armenian Dram', country: 'Armenia', symbol: '֏', flag: '🇦🇲', fallbackRateInr: 0.215, decimals: 2 },
  { code: 'ANG', name: 'Caribbean Guilder', country: 'Curacao & Sint Maarten', symbol: 'ƒ', flag: '🇨🇼', fallbackRateInr: 47.2, decimals: 2 },
  { code: 'AOA', name: 'Angolan Kwanza', country: 'Angola', symbol: 'Kz ', flag: '🇦🇴', fallbackRateInr: 0.092, decimals: 2 },
  { code: 'ARS', name: 'Argentine Peso', country: 'Argentina', symbol: 'ARS ', flag: '🇦🇷', fallbackRateInr: 0.084, decimals: 2 },
  { code: 'AWG', name: 'Aruban Florin', country: 'Aruba', symbol: 'ƒ', flag: '🇦🇼', fallbackRateInr: 47.2, decimals: 2 },
  { code: 'AZN', name: 'Azerbaijani Manat', country: 'Azerbaijan', symbol: '₼', flag: '🇦🇿', fallbackRateInr: 49.7, decimals: 2 },
  { code: 'BAM', name: 'Bosnian Mark', country: 'Bosnia', symbol: 'KM ', flag: '🇧🇦', fallbackRateInr: 46.8, decimals: 2 },
  { code: 'BBD', name: 'Barbadian Dollar', country: 'Barbados', symbol: 'Bds$', flag: '🇧🇧', fallbackRateInr: 42.25, decimals: 2 },
  { code: 'BDT', name: 'Bangladeshi Taka', country: 'Bangladesh', symbol: '৳', flag: '🇧🇩', fallbackRateInr: 0.70, decimals: 2 },
  { code: 'BGN', name: 'Bulgarian Lev', country: 'Bulgaria', symbol: 'лв ', flag: '🇧🇬', fallbackRateInr: 46.8, decimals: 2 },
  { code: 'BIF', name: 'Burundian Franc', country: 'Burundi', symbol: 'FBu ', flag: '🇧🇮', fallbackRateInr: 0.029, decimals: 0 },
  { code: 'BMD', name: 'Bermudian Dollar', country: 'Bermuda', symbol: 'BD$', flag: '🇧🇲', fallbackRateInr: 84.5, decimals: 2 },
  { code: 'BND', name: 'Brunei Dollar', country: 'Brunei', symbol: 'B$', flag: '🇧🇳', fallbackRateInr: 63.0, decimals: 2 },
  { code: 'BOB', name: 'Bolivian Boliviano', country: 'Bolivia', symbol: 'Bs ', flag: '🇧🇴', fallbackRateInr: 12.2, decimals: 2 },
  { code: 'BRL', name: 'Brazilian Real', country: 'Brazil', symbol: 'R$', flag: '🇧🇷', fallbackRateInr: 14.5, decimals: 2 },
  { code: 'BSD', name: 'Bahamian Dollar', country: 'Bahamas', symbol: 'B$', flag: '🇧🇸', fallbackRateInr: 84.5, decimals: 2 },
  { code: 'BWP', name: 'Botswana Pula', country: 'Botswana', symbol: 'P ', flag: '🇧🇼', fallbackRateInr: 6.2, decimals: 2 },
  { code: 'BYN', name: 'Belarusian Ruble', country: 'Belarus', symbol: 'Br ', flag: '🇧🇾', fallbackRateInr: 25.8, decimals: 2 },
  { code: 'BZD', name: 'Belize Dollar', country: 'Belize', symbol: 'BZ$', flag: '🇧🇿', fallbackRateInr: 42.0, decimals: 2 },
  { code: 'CLP', name: 'Chilean Peso', country: 'Chile', symbol: 'CLP ', flag: '🇨🇱', fallbackRateInr: 0.088, decimals: 0 },
  { code: 'CNY', name: 'Chinese Yuan', country: 'China', symbol: '¥', flag: '🇨🇳', fallbackRateInr: 11.7, decimals: 2 },
  { code: 'COP', name: 'Colombian Peso', country: 'Colombia', symbol: 'COP ', flag: '🇨🇴', fallbackRateInr: 0.020, decimals: 2 },
  { code: 'CRC', name: 'Costa Rican Colon', country: 'Costa Rica', symbol: '₡', flag: '🇨🇷', fallbackRateInr: 0.165, decimals: 2 },
  { code: 'CVE', name: 'Cape Verdean Escudo', country: 'Cape Verde', symbol: 'Esc ', flag: '🇨🇻', fallbackRateInr: 0.83, decimals: 2 },
  { code: 'CZK', name: 'Czech Koruna', country: 'Czech Republic', symbol: 'Kč ', flag: '🇨🇿', fallbackRateInr: 3.62, decimals: 2 },
  { code: 'DJF', name: 'Djiboutian Franc', country: 'Djibouti', symbol: 'Fdj ', flag: '🇩🇯', fallbackRateInr: 0.475, decimals: 0 },
  { code: 'DKK', name: 'Danish Krone', country: 'Denmark', symbol: 'kr ', flag: '🇩🇰', fallbackRateInr: 12.25, decimals: 2 },
  { code: 'DOP', name: 'Dominican Peso', country: 'Dominican Republic', symbol: 'RD$', flag: '🇩🇴', fallbackRateInr: 1.4, decimals: 2 },
  { code: 'DZD', name: 'Algerian Dinar', country: 'Algeria', symbol: 'DA ', flag: '🇩🇿', fallbackRateInr: 0.63, decimals: 2 },
  { code: 'EGP', name: 'Egyptian Pound', country: 'Egypt', symbol: 'E£', flag: '🇪🇬', fallbackRateInr: 1.71, decimals: 2 },
  { code: 'ETB', name: 'Ethiopian Birr', country: 'Ethiopia', symbol: 'Br ', flag: '🇪🇹', fallbackRateInr: 0.68, decimals: 2 },
  { code: 'FJD', name: 'Fijian Dollar', country: 'Fiji', symbol: 'FJ$', flag: '🇫🇯', fallbackRateInr: 37.5, decimals: 2 },
  { code: 'GEL', name: 'Georgian Lari', country: 'Georgia', symbol: '₾', flag: '🇬🇪', fallbackRateInr: 30.9, decimals: 2 },
  { code: 'GHS', name: 'Ghanaian Cedi', country: 'Ghana', symbol: '₵', flag: '🇬🇭', fallbackRateInr: 5.4, decimals: 2 },
  { code: 'GMD', name: 'Gambian Dalasi', country: 'Gambia', symbol: 'D ', flag: '🇬🇲', fallbackRateInr: 1.2, decimals: 2 },
  { code: 'GNF', name: 'Guinean Franc', country: 'Guinea', symbol: 'FG ', flag: '🇬🇳', fallbackRateInr: 0.0098, decimals: 0 },
  { code: 'GTQ', name: 'Guatemalan Quetzal', country: 'Guatemala', symbol: 'Q ', flag: '🇬🇹', fallbackRateInr: 10.95, decimals: 2 },
  { code: 'GYD', name: 'Guyanese Dollar', country: 'Guyana', symbol: 'G$', flag: '🇬🇾', fallbackRateInr: 0.404, decimals: 2 },
  { code: 'HKD', name: 'Hong Kong Dollar', country: 'Hong Kong', symbol: 'HK$', flag: '🇭🇰', fallbackRateInr: 10.85, decimals: 2 },
  { code: 'HNL', name: 'Honduran Lempira', country: 'Honduras', symbol: 'L ', flag: '🇭🇳', fallbackRateInr: 3.35, decimals: 2 },
  { code: 'HTG', name: 'Haitian Gourde', country: 'Haiti', symbol: 'G ', flag: '🇭🇹', fallbackRateInr: 0.64, decimals: 2 },
  { code: 'HUF', name: 'Hungarian Forint', country: 'Hungary', symbol: 'Ft ', flag: '🇭🇺', fallbackRateInr: 0.225, decimals: 2 },
  { code: 'IDR', name: 'Indonesian Rupiah', country: 'Indonesia', symbol: 'Rp ', flag: '🇮🇩', fallbackRateInr: 0.0053, decimals: 2 },
  { code: 'ILS', name: 'Israeli Shekel', country: 'Israel', symbol: '₪', flag: '🇮🇱', fallbackRateInr: 22.9, decimals: 2 },
  { code: 'IQD', name: 'Iraqi Dinar', country: 'Iraq', symbol: 'IQD ', flag: '🇮🇶', fallbackRateInr: 0.0645, decimals: 3 },
  { code: 'ISK', name: 'Icelandic Krona', country: 'Iceland', symbol: 'kr ', flag: '🇮🇸', fallbackRateInr: 0.612, decimals: 0 },
  { code: 'JMD', name: 'Jamaican Dollar', country: 'Jamaica', symbol: 'J$', flag: '🇯🇲', fallbackRateInr: 0.54, decimals: 2 },
  { code: 'JOD', name: 'Jordanian Dinar', country: 'Jordan', symbol: 'JD ', flag: '🇯🇴', fallbackRateInr: 119.0, decimals: 3 },
  { code: 'KES', name: 'Kenyan Shilling', country: 'Kenya', symbol: 'KSh ', flag: '🇰🇪', fallbackRateInr: 0.655, decimals: 2 },
  { code: 'KGS', name: 'Kyrgyzstani Som', country: 'Kyrgyzstan', symbol: 'с ', flag: '🇰🇬', fallbackRateInr: 0.98, decimals: 2 },
  { code: 'KHR', name: 'Cambodian Riel', country: 'Cambodia', symbol: '៛', flag: '🇰🇭', fallbackRateInr: 0.021, decimals: 2 },
  { code: 'KMF', name: 'Comorian Franc', country: 'Comoros', symbol: 'CF ', flag: '🇰🇲', fallbackRateInr: 0.186, decimals: 0 },
  { code: 'KRW', name: 'South Korean Won', country: 'South Korea', symbol: '₩', flag: '🇰🇷', fallbackRateInr: 0.061, decimals: 0 },
  { code: 'KYD', name: 'Cayman Islands Dollar', country: 'Cayman Islands', symbol: 'CI$', flag: '🇰🇾', fallbackRateInr: 101.5, decimals: 2 },
  { code: 'KZT', name: 'Kazakhstani Tenge', country: 'Kazakhstan', symbol: '₸', flag: '🇰🇿', fallbackRateInr: 0.168, decimals: 2 },
  { code: 'LAK', name: 'Laotian Kip', country: 'Laos', symbol: '₭', flag: '🇱🇦', fallbackRateInr: 0.0038, decimals: 2 },
  { code: 'LBP', name: 'Lebanese Pound', country: 'Lebanon', symbol: 'L£', flag: '🇱🇧', fallbackRateInr: 0.00094, decimals: 2 },
  { code: 'LKR', name: 'Sri Lankan Rupee', country: 'Sri Lanka', symbol: 'Rs ', flag: '🇱🇰', fallbackRateInr: 0.285, decimals: 2 },
  { code: 'LRD', name: 'Liberian Dollar', country: 'Liberia', symbol: 'L$', flag: '🇱🇷', fallbackRateInr: 0.44, decimals: 2 },
  { code: 'LYD', name: 'Libyan Dinar', country: 'Libya', symbol: 'LD ', flag: '🇱🇾', fallbackRateInr: 17.4, decimals: 3 },
  { code: 'MAD', name: 'Moroccan Dirham', country: 'Morocco', symbol: 'MAD ', flag: '🇲🇦', fallbackRateInr: 8.5, decimals: 2 },
  { code: 'MDL', name: 'Moldovan Leu', country: 'Moldova', symbol: 'L ', flag: '🇲🇩', fallbackRateInr: 4.65, decimals: 2 },
  { code: 'MGA', name: 'Malagasy Ariary', country: 'Madagascar', symbol: 'Ar ', flag: '🇲🇬', fallbackRateInr: 0.0185, decimals: 0 },
  { code: 'MKD', name: 'Macedonian Denar', country: 'North Macedonia', symbol: 'ден ', flag: '🇲🇰', fallbackRateInr: 1.48, decimals: 2 },
  { code: 'MMK', name: 'Myanmar Kyat', country: 'Myanmar', symbol: 'K ', flag: '🇲🇲', fallbackRateInr: 0.040, decimals: 2 },
  { code: 'MNT', name: 'Mongolian Tugrik', country: 'Mongolia', symbol: '₮', flag: '🇲🇳', fallbackRateInr: 0.0245, decimals: 2 },
  { code: 'MOP', name: 'Macanese Pataca', country: 'Macau', symbol: 'MOP$', flag: '🇲🇴', fallbackRateInr: 10.55, decimals: 2 },
  { code: 'MUR', name: 'Mauritian Rupee', country: 'Mauritius', symbol: 'Rs ', flag: '🇲🇺', fallbackRateInr: 1.82, decimals: 2 },
  { code: 'MVR', name: 'Maldivian Rufiyaa', country: 'Maldives', symbol: 'Rf ', flag: '🇲🇻', fallbackRateInr: 5.48, decimals: 2 },
  { code: 'MWK', name: 'Malawian Kwacha', country: 'Malawi', symbol: 'MK ', flag: '🇲🇼', fallbackRateInr: 0.048, decimals: 2 },
  { code: 'MXN', name: 'Mexican Peso', country: 'Mexico', symbol: 'MX$', flag: '🇲🇽', fallbackRateInr: 4.2, decimals: 2 },
  { code: 'MZN', name: 'Mozambican Metical', country: 'Mozambique', symbol: 'MT ', flag: '🇲🇿', fallbackRateInr: 1.32, decimals: 2 },
  { code: 'NAD', name: 'Namibian Dollar', country: 'Namibia', symbol: 'N$', flag: '🇳🇦', fallbackRateInr: 4.65, decimals: 2 },
  { code: 'NGN', name: 'Nigerian Naira', country: 'Nigeria', symbol: '₦', flag: '🇳🇬', fallbackRateInr: 0.053, decimals: 2 },
  { code: 'NIO', name: 'Nicaraguan Cordoba', country: 'Nicaragua', symbol: 'C$', flag: '🇳🇮', fallbackRateInr: 2.3, decimals: 2 },
  { code: 'NOK', name: 'Norwegian Krone', country: 'Norway', symbol: 'kr ', flag: '🇳🇴', fallbackRateInr: 7.85, decimals: 2 },
  { code: 'NPR', name: 'Nepalese Rupee', country: 'Nepal', symbol: 'रू ', flag: '🇳🇵', fallbackRateInr: 0.625, decimals: 2 },
  { code: 'PAB', name: 'Panamanian Balboa', country: 'Panama', symbol: 'B/. ', flag: '🇵🇦', fallbackRateInr: 84.5, decimals: 2 },
  { code: 'PEN', name: 'Peruvian Sol', country: 'Peru', symbol: 'S/ ', flag: '🇵🇪', fallbackRateInr: 22.5, decimals: 2 },
  { code: 'PGK', name: 'Papua New Guinean Kina', country: 'Papua New Guinea', symbol: 'K ', flag: '🇵🇬', fallbackRateInr: 21.3, decimals: 2 },
  { code: 'PHP', name: 'Philippine Peso', country: 'Philippines', symbol: '₱', flag: '🇵🇭', fallbackRateInr: 1.46, decimals: 2 },
  { code: 'PKR', name: 'Pakistani Rupee', country: 'Pakistan', symbol: 'Rs ', flag: '🇵🇰', fallbackRateInr: 0.303, decimals: 2 },
  { code: 'PLN', name: 'Polish Zloty', country: 'Poland', symbol: 'zł ', flag: '🇵🇱', fallbackRateInr: 21.2, decimals: 2 },
  { code: 'PYG', name: 'Paraguayan Guarani', country: 'Paraguay', symbol: '₲', flag: '🇵🇾', fallbackRateInr: 0.011, decimals: 0 },
  { code: 'RON', name: 'Romanian Leu', country: 'Romania', symbol: 'lei ', flag: '🇷🇴', fallbackRateInr: 18.4, decimals: 2 },
  { code: 'RSD', name: 'Serbian Dinar', country: 'Serbia', symbol: 'din ', flag: '🇷🇸', fallbackRateInr: 0.78, decimals: 2 },
  { code: 'RUB', name: 'Russian Ruble', country: 'Russia', symbol: '₽', flag: '🇷🇺', fallbackRateInr: 0.86, decimals: 2 },
  { code: 'RWF', name: 'Rwandan Franc', country: 'Rwanda', symbol: 'RF ', flag: '🇷🇼', fallbackRateInr: 0.062, decimals: 0 },
  { code: 'SBD', name: 'Solomon Islands Dollar', country: 'Solomon Islands', symbol: 'SI$', flag: '🇸🇧', fallbackRateInr: 9.95, decimals: 2 },
  { code: 'SCR', name: 'Seychellois Rupee', country: 'Seychelles', symbol: 'SR ', flag: '🇸🇨', fallbackRateInr: 6.1, decimals: 2 },
  { code: 'SEK', name: 'Swedish Krona', country: 'Sweden', symbol: 'kr ', flag: '🇸🇪', fallbackRateInr: 7.95, decimals: 2 },
  { code: 'SLL', name: 'Sierra Leonean Leone', country: 'Sierra Leone', symbol: 'Le ', flag: '🇸🇱', fallbackRateInr: 0.0037, decimals: 2 },
  { code: 'SRD', name: 'Surinamese Dollar', country: 'Suriname', symbol: 'SR$', flag: '🇸🇷', fallbackRateInr: 2.4, decimals: 2 },
  { code: 'THB', name: 'Thai Baht', country: 'Thailand', symbol: '฿', flag: '🇹🇭', fallbackRateInr: 2.48, decimals: 2 },
  { code: 'TJS', name: 'Tajikistani Somoni', country: 'Tajikistan', symbol: 'SM ', flag: '🇹🇯', fallbackRateInr: 7.9, decimals: 2 },
  { code: 'TND', name: 'Tunisian Dinar', country: 'Tunisia', symbol: 'DT ', flag: '🇹🇳', fallbackRateInr: 27.0, decimals: 3 },
  { code: 'TOP', name: 'Tongan Paanga', country: 'Tonga', symbol: 'T$', flag: '🇹🇴', fallbackRateInr: 35.6, decimals: 2 },
  { code: 'TRY', name: 'Turkish Lira', country: 'Turkey', symbol: '₺', flag: '🇹🇷', fallbackRateInr: 2.45, decimals: 2 },
  { code: 'TTD', name: 'Trinidad Dollar', country: 'Trinidad & Tobago', symbol: 'TT$', flag: '🇹🇹', fallbackRateInr: 12.45, decimals: 2 },
  { code: 'TWD', name: 'Taiwan Dollar', country: 'Taiwan', symbol: 'NT$', flag: '🇹🇼', fallbackRateInr: 2.62, decimals: 2 },
  { code: 'TZS', name: 'Tanzanian Shilling', country: 'Tanzania', symbol: 'TSh ', flag: '🇹🇿', fallbackRateInr: 0.032, decimals: 2 },
  { code: 'UAH', name: 'Ukrainian Hryvnia', country: 'Ukraine', symbol: '₴', flag: '🇺🇦', fallbackRateInr: 2.04, decimals: 2 },
  { code: 'UGX', name: 'Ugandan Shilling', country: 'Uganda', symbol: 'USh ', flag: '🇺🇬', fallbackRateInr: 0.023, decimals: 0 },
  { code: 'UYU', name: 'Uruguayan Peso', country: 'Uruguay', symbol: '$U ', flag: '🇺🇾', fallbackRateInr: 2.02, decimals: 2 },
  { code: 'UZS', name: 'Uzbekistani Som', country: 'Uzbekistan', symbol: 'soʻm ', flag: '🇺🇿', fallbackRateInr: 0.0066, decimals: 2 },
  { code: 'VND', name: 'Vietnamese Dong', country: 'Vietnam', symbol: '₫', flag: '🇻🇳', fallbackRateInr: 0.0033, decimals: 0 },
  { code: 'VUV', name: 'Vanuatu Vatu', country: 'Vanuatu', symbol: 'VT ', flag: '🇻🇺', fallbackRateInr: 0.705, decimals: 0 },
  { code: 'WST', name: 'Samoan Tala', country: 'Samoa', symbol: 'WS$', flag: '🇼🇸', fallbackRateInr: 30.6, decimals: 2 },
  { code: 'XAF', name: 'Central African CFA', country: 'Cameroon / Gabon', symbol: 'FCFA ', flag: '🇨🇲', fallbackRateInr: 0.139, decimals: 0 },
  { code: 'XCD', name: 'East Caribbean Dollar', country: 'Caribbean', symbol: 'EC$', flag: '🇦🇬', fallbackRateInr: 31.3, decimals: 2 },
  { code: 'XOF', name: 'West African CFA', country: 'Senegal / Ivory Coast', symbol: 'CFA ', flag: '🇸🇳', fallbackRateInr: 0.139, decimals: 0 },
  { code: 'XPF', name: 'CFP Franc', country: 'French Polynesia', symbol: '₣', flag: '🇵🇫', fallbackRateInr: 0.766, decimals: 0 },
  { code: 'ZAR', name: 'South African Rand', country: 'South Africa', symbol: 'R ', flag: '🇿🇦', fallbackRateInr: 4.65, decimals: 2 },
  { code: 'ZMW', name: 'Zambian Kwacha', country: 'Zambia', symbol: 'ZK ', flag: '🇿🇲', fallbackRateInr: 3.15, decimals: 2 },
];

export const WORLD_CURRENCY_MAP: Record<string, WorldCurrencyInfo> = Object.fromEntries(
  WORLD_CURRENCIES.map((c) => [c.code, c])
);

export const COUNTRY_TO_CURRENCY: Record<string, string> = {
  India: 'INR',
  'United States': 'USD',
  Canada: 'CAD',
  'United Kingdom': 'GBP',
  Australia: 'AUD',
  UAE: 'AED',
  'United Arab Emirates': 'AED',
  Singapore: 'SGD',
  'Saudi Arabia': 'SAR',
  Qatar: 'QAR',
  Kuwait: 'KWD',
  Oman: 'OMR',
  Bahrain: 'BHD',
  Germany: 'EUR',
  France: 'EUR',
  Italy: 'EUR',
  Spain: 'EUR',
  Netherlands: 'EUR',
  Ireland: 'EUR',
  Switzerland: 'CHF',
  Japan: 'JPY',
  Malaysia: 'MYR',
  Thailand: 'THB',
  'New Zealand': 'NZD',
  'South Africa': 'ZAR',
  'Hong Kong': 'HKD',
  Sweden: 'SEK',
  Norway: 'NOK',
  Denmark: 'DKK',
  Mauritius: 'MUR',
  Fiji: 'FJD',
  'Sri Lanka': 'LKR',
  Nepal: 'NPR',
  Bangladesh: 'BDT',
  Indonesia: 'IDR',
  Philippines: 'PHP',
  'South Korea': 'KRW',
  Brazil: 'BRL',
  Mexico: 'MXN',
  Kenya: 'KES',
  Nigeria: 'NGN',
  Israel: 'ILS',
  Turkey: 'TRY',
  Poland: 'PLN'
};

export function isSupportedCurrency(code?: string | null): boolean {
  if (!code) return false;
  return Boolean(WORLD_CURRENCY_MAP[String(code).trim().toUpperCase()]);
}

export function getCurrencyMeta(code?: string | null): WorldCurrencyInfo {
  const upper = String(code || 'INR').trim().toUpperCase();
  return (
    WORLD_CURRENCY_MAP[upper] || {
      code: upper,
      name: upper,
      country: 'Global',
      symbol: `${upper} `,
      flag: '🌍',
      fallbackRateInr: 84.5,
      decimals: 2
    }
  );
}

export function getWorldCurrencyRate(
  currency: string,
  config?: Partial<StoreSettings> & { currency_rates?: Record<string, number> } | null
): number {
  const code = String(currency || 'INR').trim().toUpperCase();
  if (code === 'INR') return 1;

  if (code === 'USD' && Number(config?.usd_rate) > 0) return Number(config!.usd_rate);
  if (code === 'CAD' && Number((config as any)?.cad_rate) > 0) return Number((config as any).cad_rate);
  if (code === 'GBP' && Number(config?.gbp_rate) > 0) return Number(config!.gbp_rate);
  if (code === 'EUR' && Number(config?.eur_rate) > 0) return Number(config!.eur_rate);
  if (code === 'AED' && Number(config?.aed_rate) > 0) return Number(config!.aed_rate);

  const mapRate = Number(config?.currency_rates?.[code]);
  if (Number.isFinite(mapRate) && mapRate > 0) return mapRate;

  return WORLD_CURRENCY_MAP[code]?.fallbackRateInr || 84.5;
}

export function convertInrAmount(
  amountInr: number,
  currency: string,
  config?: Partial<StoreSettings> & { currency_rates?: Record<string, number> } | null
): number {
  const safeAmount = Number(amountInr) || 0;
  const code = String(currency || 'INR').trim().toUpperCase();
  if (code === 'INR') return safeAmount;
  const rate = getWorldCurrencyRate(code, config);
  return safeAmount / rate;
}

export function formatWorldCurrency(
  amountInr: number,
  currency = 'INR',
  config?: Partial<StoreSettings> & { currency_rates?: Record<string, number> } | null,
  options?: { exactDecimals?: boolean }
): string {
  const safeAmount = Number(amountInr) || 0;
  const code = String(currency || 'INR').trim().toUpperCase();
  if (code === 'INR') {
    return `₹${Math.round(safeAmount).toLocaleString('en-IN')}`;
  }

  const meta = getCurrencyMeta(code);
  const rawConverted = convertInrAmount(safeAmount, code, config);

  if (meta.decimals === 0) {
    return `${meta.symbol}${Math.round(rawConverted).toLocaleString('en-US')}`;
  }

  if (options?.exactDecimals || rawConverted < 100) {
    const fixed = rawConverted.toFixed(meta.decimals === 3 ? 2 : 2);
    const [whole, frac] = fixed.split('.');
    return `${meta.symbol}${Number(whole).toLocaleString('en-US')}.${frac}`;
  }

  return `${meta.symbol}${Math.round(rawConverted).toLocaleString('en-US')}`;
}
