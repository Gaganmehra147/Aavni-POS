export interface User {
  id: number;
  name: string;
  username: string;
  role: 'admin' | 'manager' | 'cashier';
  is_active: number;
}

export interface StoreSettings {
  id: number;
  brand_name: string;
  legal_name: string;
  address: string;
  city: string;
  state: string;
  state_code: string;
  pincode: string;
  phone: string;
  email: string;
  tagline?: string;
  logo_url?: string;
  gstin: string;
  is_gst_registered: number;
  gst_type: string;
  invoice_prefix: string;
  invoice_next_seq: number;
  return_policy: string;
  bank_name: string;
  bank_account: string;
  bank_ifsc: string;
  upi_id: string;
  default_print_format: 'thermal-80' | 'thermal-58' | 'a4';
  tax_calculation_mode: 'exclusive' | 'inclusive';
  allow_negative_stock: number;
  whatsapp_number?: string;
  meta_pixel_id?: string;
  hero_title?: string;
  hero_subtitle?: string;
  hero_banner_url?: string;
  google_maps_url?: string;
  cloudinary_cloud_name?: string;
  cloudinary_upload_preset?: string;
  razorpay_key_id?: string;
  razorpay_key_secret?: string;
  razorpay_webhook_secret?: string;
  razorpay_multi_currency?: number;
  enable_partial_cod?: number;
  token_advance_amount?: number;
  enable_full_cod?: number;
  domestic_shipping_inr?: number;
  shiprocket_email?: string;
  shiprocket_password?: string;
  pickup_pincode?: string;
  pickup_location_name?: string;
  iec_code?: string;
  gst_lut_number?: string;
  enable_international?: number;
  intl_shipping_flat_inr?: number;
  intl_free_above_inr?: number;
  usd_rate?: number;
  cad_rate?: number;
  gbp_rate?: number;
  eur_rate?: number;
  aed_rate?: number;
  currency_rates?: Record<string, number>;
  exchange_rates_json?: string;
  exchange_rates_updated_at?: string;
}

export interface Category {
  id: number;
  name: string;
  description?: string;
}

export interface Supplier {
  id: number;
  name: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  state_code?: string;
  gstin?: string;
  balance: number;
  is_active: number;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  sku: string;
  barcode: string;
  size: string;
  color: string;
  purchase_cost: number;
  selling_price: number;
  mrp?: number;
  stock_quantity: number;
  reserved_quantity?: number;
  reorder_threshold: number;
  is_active: number;
  // Attached in search:
  product_name?: string;
  design_code?: string;
  brand?: string;
  fabric?: string;
  hsn_code?: string;
  gst_rate?: number;
  category_name?: string;
}

export interface Product {
  id: number;
  name: string;
  category_id?: number;
  category_name?: string;
  brand: string;
  design_code: string;
  description?: string;
  fabric?: string;
  hsn_code: string;
  gst_rate: number;
  supplier_id?: number;
  supplier_name?: string;
  image_url?: string;
  show_online?: number;
  is_featured?: number;
  online_price?: number;
  gallery_images?: string[];
  video_url?: string;
  alteration_note?: string;
  occasion?: string;
  pattern_print?: string;
  sleeve_length?: string;
  neck_style?: string;
  badge_type?: 'BEST_SELLER' | 'TRENDING' | 'NEW_ARRIVAL' | 'SIGNATURE';
  weight_kg?: number;
  rating_avg?: number;
  review_count?: number;
  seo_title?: string;
  seo_description?: string;
  seo_keywords?: string;
  total_stock?: number;
  variant_count?: number;
  variants: ProductVariant[];
}

export interface ProductReview {
  id: number;
  product_id: number;
  customer_id?: number;
  reviewer_name: string;
  reviewer_city?: string;
  rating: number;
  title?: string;
  comment: string;
  photo_url?: string;
  is_verified_purchase: number;
  is_approved: number;
  created_at: string;
}

export interface OnlineInquiry {
  id: number;
  product_id?: number;
  variant_id?: number;
  product_name?: string;
  design_code?: string;
  selected_size?: string;
  selected_color?: string;
  price?: number;
  customer_name: string;
  customer_phone: string;
  city?: string;
  inquiry_type: 'VIDEO_CALL' | 'SHOWROOM_VISIT' | 'HOME_DELIVERY';
  preferred_date?: string;
  notes?: string;
  status: 'NEW' | 'CONTACTED' | 'CONVERTED' | 'CLOSED';
  created_at: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  state_code?: string;
  country?: string;
  gstin?: string;
  credit_balance: number;
  notes?: string;
  tags?: string;
  wedding_date?: string;
  measurements_json?: string;
  source?: string;
  last_contacted_at?: string;
  total_bills?: number;
  total_spent?: number;
  online_orders_count?: number;
  online_spent?: number;
  inquiries_count?: number;
}

export interface OnlineOrderItem {
  id?: number;
  order_id?: number;
  product_id: number;
  variant_id: number;
  product_name: string;
  design_code: string;
  size: string;
  color: string;
  hsn_code?: string;
  gst_rate?: number;
  quantity: number;
  unit_price_inr: number;
  line_total_inr: number;
  custom_size_note?: string;
}

export interface OnlineOrder {
  id: number;
  order_number: string;
  customer_id?: number;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  shipping_address: string;
  city: string;
  state?: string;
  pincode?: string;
  country: string;
  is_international: number;
  currency_code: string;
  subtotal_inr: number;
  discount_inr: number;
  coupon_code?: string;
  shipping_inr: number;
  tax_total_inr: number;
  grand_total_inr: number;
  payment_method: 'PREPAID' | 'PARTIAL_COD' | 'COD';
  paid_amount_inr: number;
  balance_due_inr: number;
  payment_status: 'PENDING' | 'TOKEN_PAID' | 'PAID' | 'FAILED';
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  order_status: 'NEW' | 'CONFIRMED' | 'ALTERATION' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'RTO';
  courier_provider?: string;
  shiprocket_order_id?: string;
  shiprocket_shipment_id?: string;
  awb_code?: string;
  courier_name?: string;
  tracking_url?: string;
  label_url?: string;
  custom_measurements?: string;
  notes?: string;
  invoice_id?: number;
  created_at: string;
  items?: OnlineOrderItem[];
}

export interface Coupon {
  id: number;
  code: string;
  discount_type: 'PERCENT' | 'FLAT';
  discount_value: number;
  min_order_inr: number;
  max_discount_inr?: number;
  is_active: number;
  expires_at?: string;
}

export interface CartItem {
  variant_id: number;
  product_id: number;
  product_name: string;
  design_code: string;
  size: string;
  color: string;
  sku: string;
  barcode: string;
  hsn_code: string;
  available_stock: number;
  quantity: number;
  unit_price: number;
  selling_price: number;
  mrp?: number;
  purchase_cost: number;
  discount_type: 'percent' | 'flat';
  discount_value: number;
  discount_amount: number;
  gst_rate: number;
}

export interface PaymentItem {
  payment_mode: 'CASH' | 'UPI' | 'CARD' | 'CREDIT';
  amount: number;
  tendered_amount?: number;
  change_returned?: number;
  reference_no?: string;
}

export interface InvoiceItem {
  id: number;
  invoice_id: number;
  product_name: string;
  design_code: string;
  size: string;
  color: string;
  sku: string;
  barcode: string;
  hsn_code: string;
  quantity: number;
  unit_price: number;
  cost_price: number;
  discount_amount: number;
  taxable_amount: number;
  gst_rate: number;
  cgst_rate: number;
  cgst_amount: number;
  sgst_rate: number;
  sgst_amount: number;
  igst_rate: number;
  igst_amount: number;
  total_tax: number;
  line_total: number;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  invoice_date: string;
  customer_id?: number;
  customer_name: string;
  customer_phone?: string;
  customer_gstin?: string;
  customer_state_code?: string;
  cashier_id: number;
  cashier_name: string;
  invoice_type: string;
  is_interstate: number;
  subtotal: number;
  discount_total: number;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  tax_total: number;
  round_off: number;
  grand_total: number;
  status: string;
  notes?: string;
  created_at: string;
  payment_modes?: string;
  item_count?: number;
}

export interface StockMovement {
  id: number;
  variant_id: number;
  movement_type: string;
  quantity_change: number;
  previous_stock: number;
  new_stock: number;
  reference_id?: string;
  reason?: string;
  user_name?: string;
  sku?: string;
  barcode?: string;
  size?: string;
  color?: string;
  product_name?: string;
  design_code?: string;
  created_at: string;
}

export interface CashSession {
  id: number;
  session_date: string;
  opened_by: number;
  opened_by_name?: string;
  opening_cash: number;
  opened_at: string;
  closed_by?: number;
  closing_cash_actual?: number;
  expected_closing_cash?: number;
  variance?: number;
  closed_at?: string;
  status: 'OPEN' | 'CLOSED';
  remarks?: string;
}
