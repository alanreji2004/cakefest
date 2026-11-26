
export function calculateItemSubtotal(price, quantity) {
  const p = Number(price) || 0;
  const q = Number(quantity) || 0;
  return p * q;
}

export function calculateGrandTotal(items = []) {
  if (!Array.isArray(items)) return 0;
  return items.reduce((sum, item) => {
    const price = item.priceSnapshot !== undefined ? item.priceSnapshot : item.price;
    return sum + calculateItemSubtotal(price, item.quantity);
  }, 0);
}

export function calculateTotalItems(items = []) {
  if (!Array.isArray(items)) return 0;
  return items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
}
