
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
