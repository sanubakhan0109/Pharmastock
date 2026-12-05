export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function todayISO() {
  return new Date().toISOString().split('T')[0];
}

export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}

export function getStockStatus(availableStock, minStockLevel = 10) {
  const qty = Number(availableStock || 0);
  const min = Number(minStockLevel || 0);
  if (qty <= 0) {
    return {
      key: 'OUT_OF_STOCK',
      label: 'Out of Stock',
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
      dotClass: 'bg-red-500',
    };
  }
  if (qty <= min) {
    return {
      key: 'LOW_STOCK',
      label: 'Low Stock',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      dotClass: 'bg-amber-500',
    };
  }
  return {
    key: 'IN_STOCK',
    label: 'In Stock',
    badgeClass: 'bg-[#E8F4EC] text-[#174C35] border-[#2E8054]/25',
    dotClass: 'bg-[#2E8054]',
  };
}

export function getExpiryStatus(expiryDate) {
  const days = daysUntil(expiryDate);
  if (days === null) {
    return { key: 'NONE', label: 'No Expiry', days: null, badgeClass: 'bg-gray-100 text-gray-600 border-gray-200' };
  }
  if (days < 0) {
    return {
      key: 'EXPIRED',
      label: 'Expired',
      days,
      badgeClass: 'bg-red-100 text-red-800 border-red-300',
    };
  }
  if (days <= 30) {
    return {
      key: 'EXPIRING_30',
      label: `${days}d left`,
      days,
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
    };
  }
  if (days <= 60) {
    return {
      key: 'EXPIRING_60',
      label: `${days}d left`,
      days,
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    };
  }
  if (days <= 90) {
    return {
      key: 'EXPIRING_90',
      label: `${days}d left`,
      days,
      badgeClass: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    };
  }
  return {
    key: 'VALID',
    label: `${days}d left`,
    days,
    badgeClass: 'bg-[#E8F4EC] text-[#174C35] border-[#2E8054]/20',
  };
}

export function exportToCsv(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
