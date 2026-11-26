/**
 * Calculate line item subtotal
 * @param {number} price
 * @param {number} quantity
 * @returns {number}
 */
export function calculateItemSubtotal(price, quantity) {
  const p = Number(price) || 0;
  const q = Number(quantity) || 0;
  return p * q;
}

/**
 * Calculate grand total from an array of order items
 * @param {Array<{ price: number, quantity: number, priceSnapshot?: number }>} items
 * @returns {number}
 */
export function calculateGrandTotal(items = []) {
  if (!Array.isArray(items)) return 0;
  return items.reduce((sum, item) => {
    const price = item.priceSnapshot !== undefined ? item.priceSnapshot : item.price;
    return sum + calculateItemSubtotal(price, item.quantity);
  }, 0);
}

/**
 * Calculate total quantity of items from an array of items
 * @param {Array<{ quantity: number }>} items
 * @returns {number}
 */
export function calculateTotalItems(items = []) {
  if (!Array.isArray(items)) return 0;
  return items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
}
