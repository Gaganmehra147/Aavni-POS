import { Transaction } from '@libsql/client';

export function normalizePhone(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(2).replace(/^0+/, '');
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export interface UpsertCustomerInput {
  name: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  state_code?: string | null;
  country?: string | null;
  gstin?: string | null;
  source?: string;
}

/**
 * Finds or creates a unified CRM customer record by normalized phone number.
 */
export async function upsertCustomerByPhone(
  tx: Transaction,
  input: UpsertCustomerInput
): Promise<number | null> {
  const cleanPhone = normalizePhone(input.phone);
  if (!cleanPhone || cleanPhone.length < 7) return null;

  const existing = (
    await tx.execute({
      sql: 'SELECT * FROM customers WHERE phone = ? OR phone = ? LIMIT 1',
      args: [cleanPhone, `0${cleanPhone}`]
    })
  ).rows[0] as any;

  if (existing) {
    await tx.execute({
      sql: `UPDATE customers SET
              name = COALESCE(NULLIF(?, ''), name),
              email = COALESCE(NULLIF(?, ''), email),
              address = COALESCE(NULLIF(?, ''), address),
              city = COALESCE(NULLIF(?, ''), city),
              state = COALESCE(NULLIF(?, ''), state),
              country = COALESCE(NULLIF(?, ''), country),
              last_contacted_at = CURRENT_TIMESTAMP
            WHERE id = ?`,
      args: [
        input.name?.trim() || '',
        input.email?.trim() || '',
        input.address?.trim() || '',
        input.city?.trim() || '',
        input.state?.trim() || '',
        input.country?.trim() || '',
        existing.id
      ]
    });
    return Number(existing.id);
  }

  const inserted = await tx.execute({
    sql: `INSERT INTO customers (
            name, phone, email, address, city, state, state_code, country, gstin, source, last_contacted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    args: [
      (input.name || 'Customer').trim(),
      cleanPhone,
      input.email?.trim() || null,
      input.address?.trim() || null,
      input.city?.trim() || 'Jabalpur',
      input.state?.trim() || 'Madhya Pradesh',
      input.state_code || '23',
      input.country?.trim() || 'India',
      input.gstin?.trim().toUpperCase() || null,
      input.source || 'POS'
    ]
  });

  return Number(inserted.lastInsertRowid);
}
