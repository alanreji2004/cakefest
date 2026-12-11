import { toBlob } from 'html-to-image';
import { formatCurrency } from './currency.js';
import { formatTokenNumber } from './tokenFormatter.js';

/**
 * Normalizes and validates a customer phone number for WhatsApp URLs.
 * Defaults 10-digit Indian mobile numbers to +91.
 * Returns waNumber (digits only, e.g. "919876543210") and e164 (e.g. "+919876543210").
 */
export function normalizeWhatsAppPhone(rawPhone) {
  if (rawPhone === undefined || rawPhone === null) {
    return { isValid: false, waNumber: '', e164: '', error: 'Customer mobile number is missing.' };
  }

  const trimmed = String(rawPhone).trim();
  if (!trimmed) {
    return { isValid: false, waNumber: '', e164: '', error: 'Customer mobile number is missing.' };
  }

  const hasPlusPrefix = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');

  if (!digits) {
    return { isValid: false, waNumber: '', e164: '', error: 'Customer mobile number contains no valid digits.' };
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
    error: 'Invalid mobile number format. Expected a 10-digit Indian number or international number with country code.',
  };
}

/**
 * Generates the Cake Fest 2026 Christmas & New Year WhatsApp caption.
 * Keep this strictly separate from the printable/image receipt.
 */
export function buildWhatsAppCaption(order, tokenNumberOverride) {
  const rawToken = tokenNumberOverride !== undefined ? tokenNumberOverride : order?.tokenNumber;
  const cleanToken = formatTokenNumber(rawToken).replace(/^#/, '');
  const cleanTotal = formatCurrency(order?.totalAmount ?? 0, true).replace(/^₹\s*/, '');

  return [
    '🎄 Merry Christmas & Happy New Year! 🎅✨',
    '',
    'Warm wishes from St Marys Youth Association Kundara!',
    '',
    'Thank you for being a part of our Cake Fest 2026. We sincerely appreciate your support and your order.',
    '',
    '🎂 Your Cake Fest Order Details:',
    '',
    `Token Number: #${cleanToken}`,
    `Total Amount: ₹${cleanTotal}`,
    '',
    'We wish you and your family a wonderful Christmas filled with happiness, love and blessings, and a prosperous New Year!',
    '',
    'Looking forward to celebrating with you!',
    '',
    '🎁 Want to place another order?',
    'https://cakefest.vercel.app/',
    '',
    '*St Marys Youth Association Kundara*',
  ].join('\n');
}

/**
 * Builds a WhatsApp share URL with optional normalized international phone number (no "+").
 */
export function buildWhatsAppUrl({ phone = '', message = '' }) {
  const encodedMessage = encodeURIComponent(message);
  if (phone) {
    return `https://wa.me/${phone}?text=${encodedMessage}`;
  }
  return `https://wa.me/?text=${encodedMessage}`;
}

/**
 * Checks quietly whether any stylesheet blocks `.cssRules` access (e.g., non-CORS CDN or extension CSS)
 * so html-to-image does not emit SecurityError logs while scanning stylesheets.
 */
function hasRestrictedStylesheetAccess() {
  if (typeof document === 'undefined' || !document.styleSheets) return false;
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      void sheet.cssRules;
    } catch {
      return true;
    }
  }
  return false;
}

/**
 * Converts a rendered receipt DOM element into a high-resolution PNG Blob and File.
 */
export async function generateReceiptImageFile(element, tokenNumber) {
  if (!element) {
    throw new Error('Receipt element is not ready for image generation.');
  }

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system fonts if font readiness fails
    }
  }

  const pixelRatio = typeof window !== 'undefined'
    ? Math.min(Math.max(window.devicePixelRatio || 2, 2), 3)
    : 2;

  const skipFonts = hasRestrictedStylesheetAccess();
  const baseOptions = {
    pixelRatio,
    backgroundColor: '#ffffff',
    cacheBust: true,
    skipFonts,
  };

  let blob = null;
  try {
    blob = await toBlob(element, baseOptions);
  } catch {
    blob = null;
  }

  // Retry skipping external font CSS embedding if CORS/stylesheet reading blocked capture
  if (!blob && !skipFonts) {
    blob = await toBlob(element, { ...baseOptions, skipFonts: true });
  }

  if (!blob) {
    throw new Error('Could not render receipt image.');
  }

  const cleanToken = formatTokenNumber(tokenNumber)
    .replace(/^#/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '') || 'order';

  const fileName = `cakefest-2026-receipt-${cleanToken}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  return { blob, file, fileName };
}

/**
 * Triggers a browser download for the generated receipt PNG.
 */
export function downloadReceiptImage(blobOrFile, fileName) {
  const url = URL.createObjectURL(blobOrFile);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Copies the generated PNG receipt blob to the system clipboard when supported,
 * allowing instant paste (Ctrl+V) into WhatsApp Web / Desktop chats.
 */
export async function copyReceiptImageToClipboard(blob) {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Synchronous check to determine whether this device/browser should invoke the native
 * Web Share API with image files (mobile browsers) vs opening wa.me directly (desktop).
 */
export function canShareReceiptFileSync() {
  if (typeof navigator === 'undefined' || typeof File === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  if (!isMobile) return false;
  try {
    return Boolean(
      navigator.canShare({
        files: [new File([''], 'receipt.png', { type: 'image/png' })],
      })
    );
  } catch {
    return false;
  }
}

/**
 * Checks whether the current browser supports sharing the generated image file via Web Share API.
 */
export function canShareReceiptFile(file) {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  if (!isMobile) return false;
  try {
    return Boolean(navigator.canShare({ files: [file] }));
  } catch {
    return false;
  }
}

/**
 * Opens a pre-reserved browser window (created synchronously in a click handler to avoid popup blockers)
 * or falls back to window.open(url).
 */
function openTargetWhatsAppWindow(url, reservedWindow = null) {
  if (reservedWindow && !reservedWindow.closed) {
    try {
      reservedWindow.opener = null;
      reservedWindow.location.replace(url);
      return true;
    } catch {
      // Fall through to window.open
    }
  }
  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  return Boolean(opened);
}

/**
 * Safely closes an unused pre-reserved popup window if sharing fails or is aborted.
 */
export function closeReservedWindow(reservedWindow) {
  if (reservedWindow && !reservedWindow.closed) {
    try {
      reservedWindow.close();
    } catch {
      // Ignore close errors
    }
  }
}

/**
 * Prepares the receipt PNG + WhatsApp caption and invokes Web Share API (mobile) or
 * downloads/copies the image and opens https://wa.me/<phone>?text=<caption> directly.
 *
 * When requireValidPhone is true (Admin flow), missing or invalid phone returns status 'invalid_phone'.
 * When requireValidPhone is false (Customer flow), valid phone is still used in wa.me/<phone>,
 * or falls back to wa.me/?text= if absent/invalid.
 */
export async function shareOrderViaWhatsApp({
  element,
  order,
  tokenNumber,
  targetPhone = null,
  requireValidPhone = true,
  reservedWindow = null,
}) {
  let phoneResult = null;
  if (targetPhone !== null) {
    const check = normalizeWhatsAppPhone(targetPhone);
    if (!check.isValid) {
      if (requireValidPhone) {
        closeReservedWindow(reservedWindow);
        return {
          status: 'invalid_phone',
          error: check.error,
        };
      }
    } else {
      phoneResult = check;
    }
  }

  const resolvedToken = tokenNumber !== undefined ? tokenNumber : order?.tokenNumber;
  let generated;
  try {
    generated = await generateReceiptImageFile(element, resolvedToken);
  } catch (err) {
    closeReservedWindow(reservedWindow);
    throw err;
  }

  const { blob, file, fileName } = generated;
  const caption = buildWhatsAppCaption(order, resolvedToken);
  const whatsappUrl = buildWhatsAppUrl({
    phone: phoneResult ? phoneResult.waNumber : '',
    message: caption,
  });

  if (canShareReceiptFile(file)) {
    try {
      await navigator.share({
        files: [file],
        title: `Cake Fest 2026 Receipt - ${formatTokenNumber(resolvedToken)}`,
        text: caption,
      });
      closeReservedWindow(reservedWindow);

      return {
        status: 'shared',
        file,
        blob,
        fileName,
        caption,
        whatsappUrl,
        phone: phoneResult?.e164 || '',
      };
    } catch (err) {
      if (err?.name === 'AbortError') {
        closeReservedWindow(reservedWindow);
        return {
          status: 'cancelled',
          file,
          blob,
          fileName,
          caption,
          whatsappUrl,
          phone: phoneResult?.e164 || '',
        };
      }
      // Non-abort share error falls through to download + wa.me URL fallback
    }
  }

  downloadReceiptImage(blob, fileName);
  const copiedToClipboard = await copyReceiptImageToClipboard(blob);
  const opened = openTargetWhatsAppWindow(whatsappUrl, reservedWindow);

  return {
    status: 'fallback',
    popupBlocked: !opened,
    copiedToClipboard,
    file,
    blob,
    fileName,
    caption,
    whatsappUrl,
    phone: phoneResult?.e164 || '',
  };
}
