
export function formatDateTime(timestamp) {
  if (!timestamp) return 'N/A';
  let date;
  if (timestamp && typeof timestamp.toDate === 'function') {
    date = timestamp.toDate();
  } else if (timestamp instanceof Date) {
    date = timestamp;
  } else if (typeof timestamp === 'string' || typeof timestamp === 'number') {
    date = new Date(timestamp);
  } else if (timestamp.seconds) {
    date = new Date(timestamp.seconds * 1000);
  } else {
    return 'N/A';
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function sanitizeCSVField(val) {
  const str = String(val ?? '');
  const escaped = str.replace(/"/g, '""');
  // Prevent CSV/Excel formula injection
  if (/^[=+\-@\t\r]/.test(escaped)) {
    return `"'${escaped}"`;
  }
  return `"${escaped}"`;
}

export function exportOrdersToCSV(orders = [], filename = `st_marys_cakefest_orders_${Date.now()}.csv`) {
  const headers = [
    'Token Number',
    'Customer Name',
    'Mobile Number',
    'Items Summary',
    'Total Items',
    'Grand Total (INR)',
    'Status',
    'Order Date & Time',
    'Order ID'
  ];

  const rows = orders.map((order) => {
    const itemsSummary = (order.items || [])
      .map((item) => `${item.cakeNameSnapshot || item.name} (${item.weightSnapshot || item.weight}${item.weightUnitSnapshot || item.weightUnit}) x${item.quantity}`)
      .join('; ');

    const tokenFormatted = `#${String(order.tokenNumber ?? '').padStart(3, '0')}`;
    const dateFormatted = formatDateTime(order.createdAt);

    return [
      sanitizeCSVField(tokenFormatted),
      sanitizeCSVField(order.customerName || ''),
      sanitizeCSVField(order.mobileNumber || ''),
      sanitizeCSVField(itemsSummary),
      order.totalItems || 0,
      order.totalAmount || 0,
      sanitizeCSVField(order.status || 'active'),
      sanitizeCSVField(dateFormatted),
      sanitizeCSVField(order.id || order.orderId || '')
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportOrdersToJSON(orders = [], filename = `st_marys_cakefest_backup_${Date.now()}.json`) {
  const exportData = {
    exportedAt: new Date().toISOString(),
    organization: "St. Mary's Youth Association, Kundara",
    event: "St. Mary's Cake Fest",
    totalOrdersCount: orders.length,
    orders: orders.map(order => ({
      ...order,
      createdAtFormatted: formatDateTime(order.createdAt),
      updatedAtFormatted: formatDateTime(order.updatedAt)
    }))
  };

  const jsonString = JSON.stringify(exportData, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
