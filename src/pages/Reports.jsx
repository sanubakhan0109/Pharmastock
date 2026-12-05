import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { salesService } from '../services/salesService';
import { purchaseService } from '../services/purchaseService';
import { productService } from '../services/productService';
import { batchService } from '../services/batchService';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { daysUntil, exportToCsv, formatCurrency, formatDate } from '../utils/formatters';

const REPORT_TYPES = [
  { id: 'daily_sales', label: 'Daily Sales Report' },
  { id: 'weekly_sales', label: 'Weekly Sales Report' },
  { id: 'monthly_sales', label: 'Monthly Sales Report' },
  { id: 'purchase', label: 'Purchase Report' },
  { id: 'inventory', label: 'Inventory Report' },
  { id: 'low_stock', label: 'Low Stock Report' },
  { id: 'expiry', label: 'Expiry Report' },
  { id: 'category_inventory', label: 'Category-wise Inventory Report' },
  { id: 'best_selling', label: 'Best Selling Products' },
];

export default function Reports() {
  const { categories, inventoryVersion } = useInventory();
  const toast = useToast();

  const [reportType, setReportType] = useState('inventory');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);

  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [products, setProducts] = useState([]);
  const [batches, setBatches] = useState([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [s, pur, prod, bat] = await Promise.all([
        salesService.fetchSales(500),
        purchaseService.fetchPurchases(),
        productService.fetchProducts({ page: 1, pageSize: 1000 }),
        batchService.fetchAllBatchesWithProduct(),
      ]);
      setSales(s);
      setPurchases(pur);
      setProducts(prod.data);
      setBatches(bat);
    } catch (err) {
      toast.error(err.message || 'Failed to load report data');
    } finally {
      setLoading(false);
    }
  }, [inventoryVersion, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const inDateRange = useCallback(
    (dateStr) => {
      if (!dateStr) return true;
      const d = String(dateStr).slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    },
    [fromDate, toDate]
  );

  const tableModel = useMemo(() => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const weekAgoStr = new Date(today.getTime() - 7 * 86400000).toISOString().split('T')[0];
    const monthPrefix = todayStr.slice(0, 7);

    switch (reportType) {
      case 'daily_sales': {
        const rows = sales
          .filter((s) => String(s.sale_date).slice(0, 10) === todayStr)
          .map((s) => [s.invoice_number, formatDate(s.sale_date), s.customer_name || 'Walk-in', s.payment_method, formatCurrency(s.total_amount)]);
        return { headers: ['Invoice #', 'Date', 'Customer', 'Payment', 'Total'], rows };
      }
      case 'weekly_sales': {
        const rows = sales
          .filter((s) => String(s.sale_date).slice(0, 10) >= weekAgoStr)
          .map((s) => [s.invoice_number, formatDate(s.sale_date), s.customer_name || 'Walk-in', s.payment_method, formatCurrency(s.total_amount)]);
        return { headers: ['Invoice #', 'Date', 'Customer', 'Payment', 'Total'], rows };
      }
      case 'monthly_sales': {
        const rows = sales
          .filter((s) => (fromDate || toDate ? inDateRange(s.sale_date) : String(s.sale_date).startsWith(monthPrefix)))
          .map((s) => [s.invoice_number, formatDate(s.sale_date), s.customer_name || 'Walk-in', s.payment_method, formatCurrency(s.total_amount)]);
        return { headers: ['Invoice #', 'Date', 'Customer', 'Payment', 'Total'], rows };
      }
      case 'purchase': {
        const rows = purchases
          .filter((p) => inDateRange(p.purchase_date))
          .map((p) => [p.invoice_number, formatDate(p.purchase_date), p.supplier_name, p.items?.length || 0, formatCurrency(p.total_amount)]);
        return { headers: ['Invoice #', 'Date', 'Supplier', 'Items', 'Total Amount'], rows };
      }
      case 'low_stock': {
        const rows = products
          .filter((p) => p.available_stock <= p.minimum_stock_level)
          .map((p) => [p.name, p.category_name, p.subcategory_name, p.available_stock, p.minimum_stock_level]);
        return { headers: ['Product', 'Category', 'Subcategory', 'Available Stock', 'Min Level'], rows };
      }
      case 'expiry': {
        const rows = batches
          .filter((b) => b.quantity > 0 && (daysUntil(b.expiry_date) ?? 999) <= 90)
          .map((b) => [b.product_name, b.batch_number, b.quantity, formatDate(b.expiry_date), daysUntil(b.expiry_date)]);
        return { headers: ['Product', 'Batch #', 'Quantity', 'Expiry Date', 'Days Left'], rows };
      }
      case 'category_inventory': {
        const rows = categories.map((c) => {
          const catProds = products.filter((p) => p.category_id === c.id);
          const units = catProds.reduce((sum, p) => sum + Number(p.available_stock || 0), 0);
          const value = catProds.reduce((sum, p) => sum + Number(p.available_stock || 0) * Number(p.selling_price || 0), 0);
          return [c.name, c.subcategories?.length || 0, catProds.length, units, formatCurrency(value)];
        });
        return { headers: ['Category', 'Subcategories', 'Products', 'Active Units', 'Retail Value'], rows };
      }
      case 'best_selling': {
        const agg = {};
        for (const s of sales.filter((x) => inDateRange(x.sale_date))) {
          for (const it of s.items || []) {
            if (!agg[it.product_id]) {
              agg[it.product_id] = { name: it.product_name, qty: 0, rev: 0 };
            }
            agg[it.product_id].qty += Number(it.quantity || 0);
            agg[it.product_id].rev += Number(it.total_price || 0);
          }
        }
        const rows = Object.values(agg)
          .sort((a, b) => b.qty - a.qty)
          .map((r) => [r.name, r.qty, formatCurrency(r.rev)]);
        return { headers: ['Product', 'Units Sold', 'Total Revenue'], rows };
      }
      default: {
        const rows = products.map((p) => [
          p.name,
          p.brand || '—',
          p.category_name,
          p.available_stock,
          formatCurrency(p.purchase_price),
          formatCurrency(p.selling_price),
        ]);
        return { headers: ['Product', 'Brand', 'Category', 'Available Qty', 'Purchase Price', 'Selling Price'], rows };
      }
    }
  }, [reportType, sales, purchases, products, batches, categories, fromDate, toDate, inDateRange]);

  const handleExport = () => {
    exportToCsv(`pharmastock-${reportType}-report.csv`, tableModel.headers, tableModel.rows);
    toast.success('CSV report downloaded');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#202A25]">Reports</h1>
          <p className="text-sm text-[#7B8580] mt-1">
            Generate, filter, and export pharmacy sales, purchase, expiry, and inventory reports.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={tableModel.rows.length === 0}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold shadow-sm disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Report Tabs + Date Filter */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {REPORT_TYPES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setReportType(r.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                reportType === r.id
                  ? 'bg-[#174C35] text-white'
                  : 'bg-[#F8FAF9] text-[#202A25] hover:bg-[#E8F4EC]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100 text-xs">
          <span className="font-semibold text-[#7B8580]">Date Filter:</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-gray-200"
          />
          <span className="text-[#7B8580]">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-gray-200"
          />
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className="text-[#2E8054] font-semibold hover:underline"
            >
              Reset Dates
            </button>
          )}
        </div>
      </div>

      {/* Report Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#7B8580]">Generating report...</div>
        ) : tableModel.rows.length === 0 ? (
          <div className="p-10 text-center">
            <FileSpreadsheet className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-[#7B8580]">No records found for this report criteria.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAF9] border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-[#7B8580]">
                  {tableModel.headers.map((h) => (
                    <th key={h} className="py-3 px-4">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {tableModel.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#F8FAF9]/60">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-3 px-4 text-[#202A25]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
