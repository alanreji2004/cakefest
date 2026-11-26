/**
 * Format token number with padding (e.g., 0 -> #000, 1 -> #001, 24 -> #024, 105 -> #105)
 * @param {number|string} tokenNumber
 * @param {number} minDigits
 * @returns {string}
 */
export function formatTokenNumber(tokenNumber, minDigits = 3) {
  if (tokenNumber === undefined || tokenNumber === null || tokenNumber === '') {
    return '#---';
  }
  const num = parseInt(tokenNumber, 10);
  if (isNaN(num)) {
    return `#${tokenNumber}`;
  }
  return `#${String(num).padStart(minDigits, '0')}`;
}
