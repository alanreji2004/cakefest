import { jsPDF } from 'jspdf';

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

function isOrderActiveOrCompleted(order) {
  return (order.status || 'active').toLowerCase() !== 'cancelled' && !order.isDeactivated;
}

function getItemKey(item) {
  if (item.cakeId) return `id:${item.cakeId}`;
  const name = (item.cakeNameSnapshot || item.name || 'Cake').trim().toLowerCase();
  const weight = item.weightSnapshot ?? item.weight ?? '';
  const unit = (item.weightUnitSnapshot || item.weightUnit || '').trim().toLowerCase();
  return `name:${name}|${weight}|${unit}`;
}

/**
 * Builds deterministic cake columns combining catalogue cakes and any historical items in orders.
 * Automatically disambiguates duplicate cake names by appending weight + unit.
 */
function buildCakeColumns(orders = [], cakes = []) {
  const columnMap = new Map();

  // 1. Add all catalogue cakes first
  for (const cake of cakes) {
    const id = cake.id || cake.cakeId;
    const key = id ? `id:${id}` : getItemKey(cake);
    if (!columnMap.has(key)) {
      columnMap.set(key, {
        key,
        name: (cake.name || 'Cake').trim(),
        weight: cake.weight ?? '',
        weightUnit: cake.weightUnit || 'g',
      });
    }
  }

  // 2. Include any historical/deleted cakes present in orders
  for (const order of orders) {
    for (const item of order.items || []) {
      const key = getItemKey(item);
      if (!columnMap.has(key)) {
        columnMap.set(key, {
          key,
          name: (item.cakeNameSnapshot || item.name || 'Cake').trim(),
          weight: item.weightSnapshot ?? item.weight ?? '',
          weightUnit: item.weightUnitSnapshot || item.weightUnit || 'g',
        });
      }
    }
  }

  const columns = Array.from(columnMap.values());

  // Count name occurrences to disambiguate only when duplicates exist
  const nameCounts = new Map();
  for (const col of columns) {
    const lower = col.name.toLowerCase();
    nameCounts.set(lower, (nameCounts.get(lower) || 0) + 1);
  }

  return columns.map((col) => {
    const hasDuplicateName = (nameCounts.get(col.name.toLowerCase()) || 0) > 1;
    const weightLabel = col.weight !== '' ? `${col.weight}${col.weightUnit}` : '';
    const header = hasDuplicateName && weightLabel ? `${col.name} (${weightLabel})` : col.name;
    const summaryLabel = weightLabel ? `${col.name} (${weightLabel})` : col.name;
    return {
      ...col,
      header,
      summaryLabel,
    };
  });
}

function formatPdfCurrency(amount) {
  const num = Number(amount) || 0;
  return `Rs. ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(num)}`;
}

/**
 * 1. Download Order Stickers PDF:
 *    A4 portrait sheet with 3 columns per page of square packing slips containing:
 *    - Big Token Number
 *    - Customer Name & Mobile
 *    - Ordered Cakes & Quantities
 *    - Total Cost
 */
export function downloadOrderStickersPDF(
  orders = [],
  filename = `st_marys_cakefest_stickers_${new Date().toISOString().slice(0, 10)}.pdf`
) {
  const printableOrders = orders
    .filter(isOrderActiveOrCompleted)
    .sort((a, b) => (Number(a.tokenNumber) || 0) - (Number(b.tokenNumber) || 0));

  if (printableOrders.length === 0) {
    throw new Error('No active or completed orders available to generate stickers.');
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // A4: 210mm x 297mm -> 3 columns of 62mm x 62mm squares, 4 rows per page (12 stickers/page)
  const marginX = 8;
  const marginY = 12;
  const gapX = 4;
  const gapY = 6;
  const cols = 3;
  const rows = 4;
  const perPage = cols * rows;
  const size = 62; // exact square sticker

  printableOrders.forEach((order, index) => {
    if (index > 0 && index % perPage === 0) {
      doc.addPage();
    }

    const posInPage = index % perPage;
    const col = posInPage % cols;
    const row = Math.floor(posInPage / cols);
    const x = marginX + col * (size + gapX);
    const y = marginY + row * (size + gapY);

    // Subtle page header once per page
    if (posInPage === 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(120, 113, 108);
      doc.text("ST. MARY'S CAKE FEST 2026 - ORDER PACKING STICKERS", marginX, 7.5);
      const pageNum = Math.floor(index / perPage) + 1;
      const totalPages = Math.ceil(printableOrders.length / perPage);
      doc.setFont('helvetica', 'normal');
      doc.text(`Page ${pageNum} of ${totalPages}`, 210 - marginX, 7.5, { align: 'right' });
    }

    // Outer dashed cut border (square)
    doc.setDrawColor(168, 162, 158);
    doc.setLineWidth(0.3);
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.rect(x, y, size, size);
    doc.setLineDashPattern([], 0);

    // Top Token Header Strip
    const headerH = 14.5;
    doc.setFillColor(254, 243, 199); // warm light amber
    doc.rect(x, y, size, headerH, 'F');
    doc.setDrawColor(217, 119, 6);
    doc.setLineWidth(0.3);
    doc.line(x, y + headerH, x + size, y + headerH);

    // Big Token Number
    const tokenText = `#${String(order.tokenNumber ?? '').padStart(3, '0')}`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(19);
    doc.setTextColor(120, 53, 15);
    doc.text(tokenText, x + 3, y + 10.5);

    // Right side of header: small fest label + item count
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(146, 64, 14);
    doc.text('CAKE FEST 2026', x + size - 2.5, y + 5.5, { align: 'right' });

    const totalItemsCount = Number(order.totalItems) || 0;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(87, 83, 78);
    doc.text(
      `${totalItemsCount} ${totalItemsCount === 1 ? 'cake' : 'cakes'}`,
      x + size - 2.5,
      y + 10.5,
      { align: 'right' }
    );

    // Customer Info Section
    let cursorY = y + headerH + 4.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(28, 25, 23);
    const nameLines = doc.splitTextToSize((order.customerName || 'Customer').trim(), size - 6);
    doc.text(nameLines[0], x + 3, cursorY);

    cursorY += 3.8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(87, 83, 78);
    doc.text(`Ph: ${order.mobileNumber || 'N/A'}`, x + 3, cursorY);

    // Divider line
    cursorY += 2.2;
    doc.setDrawColor(231, 229, 228);
    doc.setLineWidth(0.25);
    doc.line(x + 2.5, cursorY, x + size - 2.5, cursorY);

    // Ordered Cakes List
    cursorY += 3.6;
    const footerH = 9;
    const maxItemsY = y + size - footerH - 1.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(41, 37, 36);

    const items = order.items || [];
    const wrappedItemLines = [];
    for (const item of items) {
      const cName = item.cakeNameSnapshot || item.name || 'Cake';
      const weight = item.weightSnapshot ?? item.weight ?? '';
      const unit = item.weightUnitSnapshot || item.weightUnit || 'g';
      const qty = Number(item.quantity) || 1;
      const label = `- ${cName} (${weight}${unit}) x ${qty}`;
      const lines = doc.splitTextToSize(label, size - 6);
      for (const l of lines) {
        wrappedItemLines.push(l);
      }
    }

    const lineStep = 3.1;
    const maxLines = Math.max(1, Math.floor((maxItemsY - cursorY) / lineStep) + 1);
    for (let li = 0; li < Math.min(wrappedItemLines.length, maxLines); li++) {
      if (li === maxLines - 1 && wrappedItemLines.length > maxLines) {
        doc.setFont('helvetica', 'italic');
        doc.text('...more items (see receipt)', x + 3, cursorY);
      } else {
        doc.text(wrappedItemLines[li], x + 3, cursorY);
      }
      cursorY += lineStep;
    }

    // Bottom Total Cost Footer
    const footerY = y + size - footerH;
    doc.setFillColor(248, 248, 247);
    doc.rect(x, footerY, size, footerH, 'F');
    doc.setDrawColor(214, 211, 209);
    doc.setLineWidth(0.25);
    doc.line(x, footerY, x + size, footerY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(87, 83, 78);
    doc.text('TOTAL COST', x + 3, footerY + 5.7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(146, 64, 14);
    doc.text(formatPdfCurrency(order.totalAmount), x + size - 3, footerY + 5.8, { align: 'right' });
  });

  doc.save(filename);
  return printableOrders.length;
}

/**
 * 2. Download Cake Count PDF:
 *    Excel-like bordered table with headings: "Cake" and "Count"
 *    and a highlighted "Total Count" summary row at the bottom.
 */
export function downloadCakeCountPDF(
  orders = [],
  cakes = [],
  filename = `st_marys_cakefest_cake_counts_${new Date().toISOString().slice(0, 10)}.pdf`
) {
  const activeOrders = orders.filter(isOrderActiveOrCompleted);
  const columns = buildCakeColumns(activeOrders, cakes);

  // Sum quantities per cake column across all non-cancelled orders
  const countsMap = new Map();
  for (const col of columns) {
    countsMap.set(col.key, 0);
  }

  for (const order of activeOrders) {
    for (const item of order.items || []) {
      const key = getItemKey(item);
      const qty = Number(item.quantity) || 0;
      countsMap.set(key, (countsMap.get(key) || 0) + qty);
    }
  }

  const rowsData = columns.map((col) => ({
    cakeName: col.summaryLabel,
    count: countsMap.get(col.key) || 0,
  }));

  const grandTotalCount = rowsData.reduce((sum, r) => sum + r.count, 0);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const marginX = 16;
  const tableW = 178; // 210 - 32
  const cakeColW = 136;
  const countColW = tableW - cakeColW; // 42mm
  const rowHeight = 9.5;

  const drawReportHeader = (startY) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(28, 25, 23);
    doc.text("St. Mary's Cake Fest 2026 - Cake Count Sheet", marginX, startY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(87, 83, 78);
    doc.text(
      `St. Mary's Youth Association Kundara  |  Active/Completed Orders: ${activeOrders.length}  |  Generated: ${formatDateTime(new Date())}`,
      marginX,
      startY + 6
    );
    return startY + 13;
  };

  const drawTableHeader = (yPos) => {
    // Excel-style grey header cells
    doc.setFillColor(229, 231, 235);
    doc.setDrawColor(107, 114, 128);
    doc.setLineWidth(0.35);
    doc.rect(marginX, yPos, cakeColW, rowHeight, 'FD');
    doc.rect(marginX + cakeColW, yPos, countColW, rowHeight, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(17, 24, 39);
    doc.text('Cake', marginX + 4, yPos + 6.3);
    doc.text('Count', marginX + cakeColW + countColW / 2, yPos + 6.3, { align: 'center' });

    return yPos + rowHeight;
  };

  let cursorY = drawReportHeader(18);
  cursorY = drawTableHeader(cursorY);

  rowsData.forEach((row, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const wrappedName = doc.splitTextToSize(row.cakeName, cakeColW - 8);
    const dynamicRowH = Math.max(rowHeight, wrappedName.length * 4.8 + 4.5);

    // Page break if near bottom
    if (cursorY + dynamicRowH > 274) {
      doc.addPage();
      cursorY = drawTableHeader(18);
    }

    // Alternating light Excel row background
    if (idx % 2 === 1) {
      doc.setFillColor(249, 250, 251);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.setDrawColor(156, 163, 175);
    doc.setLineWidth(0.25);

    doc.rect(marginX, cursorY, cakeColW, dynamicRowH, 'FD');
    doc.rect(marginX + cakeColW, cursorY, countColW, dynamicRowH, 'FD');

    doc.setTextColor(28, 25, 23);
    doc.text(wrappedName, marginX + 4, cursorY + 6.2);

    doc.setFont('helvetica', 'bold');
    doc.text(
      String(row.count),
      marginX + cakeColW + countColW / 2,
      cursorY + dynamicRowH / 2 + 1.5,
      { align: 'center' }
    );

    cursorY += dynamicRowH;
  });

  // Total Count Row at the End
  if (cursorY + rowHeight + 2 > 282) {
    doc.addPage();
    cursorY = drawTableHeader(18);
  }

  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(120, 53, 15);
  doc.setLineWidth(0.45);
  const totalRowH = 10.5;
  doc.rect(marginX, cursorY, cakeColW, totalRowH, 'FD');
  doc.rect(marginX + cakeColW, cursorY, countColW, totalRowH, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(120, 53, 15);
  doc.text('Total Count', marginX + 4, cursorY + 6.8);
  doc.text(String(grandTotalCount), marginX + cakeColW + countColW / 2, cursorY + 6.8, {
    align: 'center',
  });

  doc.save(filename);
  return { cakeTypes: rowsData.length, totalCount: grandTotalCount };
}

/**
 * 3. Admin Panel CSV Export:
 *    Every cake name is a dedicated column heading for each customer row,
 *    displaying the ordered count (or 0 if that cake was not ordered).
 */
export function exportOrdersToCSV(
  orders = [],
  filename = `st_marys_cakefest_orders_${Date.now()}.csv`,
  cakes = []
) {
  const cakeColumns = buildCakeColumns(orders, cakes);

  const headers = [
    'Token Number',
    'Customer Name',
    'Mobile Number',
    ...cakeColumns.map((col) => col.header),
    'Total Items',
    'Grand Total (INR)',
    'Status',
    'Payment Mode',
    'Counter',
    'Counter Remarks',
    'Order Date & Time',
    'Order ID',
  ];

  const rows = orders.map((order) => {
    const qtyByKey = new Map();
    for (const item of order.items || []) {
      const key = getItemKey(item);
      qtyByKey.set(key, (qtyByKey.get(key) || 0) + (Number(item.quantity) || 0));
    }

    const tokenFormatted = `#${String(order.tokenNumber ?? '').padStart(3, '0')}`;
    const dateFormatted = formatDateTime(order.createdAt);
    const cakeCounts = cakeColumns.map((col) => qtyByKey.get(col.key) || 0);

    return [
      sanitizeCSVField(tokenFormatted),
      sanitizeCSVField(order.customerName || ''),
      sanitizeCSVField(order.mobileNumber || ''),
      ...cakeCounts,
      order.totalItems || 0,
      order.totalAmount || 0,
      sanitizeCSVField(order.status || 'active'),
      sanitizeCSVField(order.paymentMode ? order.paymentMode.toUpperCase() : ''),
      sanitizeCSVField(order.counterNumber ? `Counter ${order.counterNumber}` : ''),
      sanitizeCSVField(order.remarks || ''),
      sanitizeCSVField(dateFormatted),
      sanitizeCSVField(order.id || order.orderId || ''),
    ].join(',');
  });

  const csvContent = [
    headers.map(sanitizeCSVField).join(','),
    ...rows,
  ].join('\r\n');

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
    orders: orders.map((order) => ({
      ...order,
      createdAtFormatted: formatDateTime(order.createdAt),
      updatedAtFormatted: formatDateTime(order.updatedAt),
    })),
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
