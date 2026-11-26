/**
 * Format an amount in Indian Rupees (₹)
 * @param {number} amount
 * @param {boolean} includeDecimals
 * @returns {string} e.g. "₹450" or "₹1,250.00"
 */
export function formatCurrency(amount, includeDecimals = false) {
  if (amount === undefined || amount === null || isNaN(amount)) {
    return '₹0';
  }
  
  const num = Number(amount);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: includeDecimals ? 2 : 0,
    minimumFractionDigits: includeDecimals ? 2 : 0,
  }).format(num);
}
