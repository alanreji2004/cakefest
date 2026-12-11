import { formatCurrency } from './currency.js';
import { formatTokenNumber } from './tokenFormatter.js';

/**
 * Normalizes and validates a customer phone number for WhatsApp URLs.
 * Defaults 10-digit Indian mobile numbers to +91.
 * Returns waNumber (digits only, e.g. "919876543210") and e164 (e.g. "+919876543210").
 */
export function normalizeWhatsAppPhone(rawPhone) {
  if (rawPhone === undefined || rawPhone === null) {
    return { isValid: false, waNumber: '', e164: '', error: 'Customer phone number is missing.' };
  }

  const trimmed = String(rawPhone).trim();
  if (!trimmed) {
    return { isValid: false, waNumber: '', e164: '', error: 'Customer phone number is missing.' };
  }

  const hasPlusPrefix = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');

  if (!digits) {
    return { isValid: false, waNumber: '', e164: '', error: 'Customer phone number contains no valid digits.' };
  }

  if (hasPlusPrefix) {
    if (digits.startsWith('91')) {
      const local = digits.slice(2);
      if (local.length !== 10 || !/^[6-9]\d{9}$/.test(local)) {
        return { isValid: false, waNumber: '', e164: '', error: 'Invalid Indian mobile number (+91).' };
      }
      return { isValid: true, waNumber: digits, e164: `+${digits}` };
    }

    if (digits.length < 8 || digits.length > 15 || digits.startsWith('0')) {
      return { isValid: false, waNumber: '', e164: '', error: 'Invalid international mobile number.' };
    }
    return { isValid: true, waNumber: digits, e164: `+${digits}` };
  }

  // Handle "00..." international prefix without "+"
  if (digits.startsWith('00') && digits.length >= 10) {
    const intlDigits = digits.slice(2);
    if (intlDigits.startsWith('91')) {
      const local = intlDigits.slice(2);
      if (local.length === 10 && /^[6-9]\d{9}$/.test(local)) {
        return { isValid: true, waNumber: intlDigits, e164: `+${intlDigits}` };
      }
      return { isValid: false, waNumber: '', e164: '', error: 'Invalid Indian mobile number.' };
    }
    if (intlDigits.length >= 8 && intlDigits.length <= 15 && !intlDigits.startsWith('0')) {
      return { isValid: true, waNumber: intlDigits, e164: `+${intlDigits}` };
    }
  }

  // 10-digit Indian mobile without country code -> prepend 91
  if (digits.length === 10) {
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return { isValid: false, waNumber: '', e164: '', error: 'Invalid 10-digit Indian mobile number.' };
    }
    return { isValid: true, waNumber: `91${digits}`, e164: `+91${digits}` };
  }

  // 11-digit Indian mobile starting with 0
  if (digits.length === 11 && digits.startsWith('0')) {
    const local = digits.slice(1);
    if (!/^[6-9]\d{9}$/.test(local)) {
      return { isValid: false, waNumber: '', e164: '', error: 'Invalid Indian mobile number.' };
    }
    return { isValid: true, waNumber: `91${local}`, e164: `+91${local}` };
  }

  // 12-digit Indian mobile starting with 91
  if (digits.length === 12 && digits.startsWith('91')) {
    const local = digits.slice(2);
    if (!/^[6-9]\d{9}$/.test(local)) {
      return { isValid: false, waNumber: '', e164: '', error: 'Invalid Indian mobile number.' };
    }
    return { isValid: true, waNumber: digits, e164: `+${digits}` };
  }

  return {
    isValid: false,
    waNumber: '',
    e164: '',
    error: 'Invalid phone number format. Expected a 10-digit Indian number or international number with country code.',
  };
}

/**
 * Formats an order's cake line items into readable bullet lines for WhatsApp text messages.
 */
export function formatOrderedCakesLines(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return ['• Cake order details unavailable'];
  }

  return items.map((item) => {
    const name = item.cakeNameSnapshot || item.name || 'Cake';
    const weight = item.weightSnapshot ?? item.weight ?? '';
    const unit = item.weightUnitSnapshot || item.weightUnit || 'g';
    const weightLabel = weight !== '' ? ` (${weight}${unit})` : '';
    const quantity = Number(item.quantity) || 1;
    const price = Number(item.priceSnapshot !== undefined ? item.priceSnapshot : item.price) || 0;
    const subtotal = item.subtotal !== undefined ? item.subtotal : price * quantity;
    return `• ${name}${weightLabel} × ${quantity} — ${formatCurrency(subtotal)}`;
  });
}

/**
 * Builds the Cake Fest 2026 WhatsApp text message containing festive wishes,
 * event details (December 20th, Sunday), customer name, token number, ordered cakes,
 * total amount, and pickup counter Cash / GPay payment note.
 */
export function buildWhatsAppTextMessage(order, tokenNumberOverride) {
  const rawToken = tokenNumberOverride !== undefined ? tokenNumberOverride : order?.tokenNumber;
  const formattedToken = formatTokenNumber(rawToken);
  const customerName = (order?.customerName || 'Valued Customer').trim();
  const formattedTotal = formatCurrency(order?.totalAmount ?? 0, true);
  const cakeLines = formatOrderedCakesLines(order?.items);

  return [
    '*Merry Christmas & Happy New Year!*',
    '',
    "Thank you for your order at *Cake Fest 2026* by *St. Mary's Youth Association Kundara*.",
    '',
    '*Pickup Date:* Sunday, December 20th',
    `*Order Number:* ${formattedToken}`,
    `*Name:* ${customerName}`,
    '',
    '*Ordered Cakes:*',
    ...cakeLines,
    '',
    `*Total Amount:* ${formattedTotal}`,
    '',
    '*Payment:* Please pay at the pickup counter using *Cash* or *GPay*.',
    '',
    'Looking forward to celebrating with you!',
    'Order again: https://cakefest.vercel.app/',
  ].join('\n');
}

/**
 * Builds a direct WhatsApp click-to-chat URL: https://wa.me/<phone>?text=<encodedMessage>
 */
export function buildWhatsAppUrl({ phone = '', message = '' }) {
  const encodedMessage = encodeURIComponent(message);
  if (phone) {
    return `https://wa.me/${phone}?text=${encodedMessage}`;
  }
  return `https://wa.me/?text=${encodedMessage}`;
}

/**
 * Validates/normalizes the phone number and opens https://wa.me/<phone>?text=<message>
 * synchronously in a new tab so browsers do not block it.
 */
export function openWhatsAppTextShare({
  order,
  tokenNumber,
  targetPhone,
  requireValidPhone = true,
}) {
  const rawPhone =
    targetPhone !== undefined
      ? targetPhone
      : order?.mobileNumber || order?.phone || order?.mobile || '';

  const phoneCheck = normalizeWhatsAppPhone(rawPhone);
  if (!phoneCheck.isValid && requireValidPhone) {
    return {
      ok: false,
      error: phoneCheck.error,
      url: '',
      phone: '',
    };
  }

  const message = buildWhatsAppTextMessage(order, tokenNumber);
  const url = buildWhatsAppUrl({
    phone: phoneCheck.isValid ? phoneCheck.waNumber : '',
    message,
  });

  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  return {
    ok: true,
    url,
    phone: phoneCheck.e164 || '',
    message,
  };
}
