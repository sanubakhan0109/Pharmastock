import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Boxes,
  CalendarClock,
  IndianRupee,
  Layers,
  Package,
  PackageX,
  ReceiptText,
} from 'lucide-react';
import { analyticsService } from '../services/analyticsService';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, formatDateTime } from '../utils/formatters';

const CHART_COLORS = ['#174C35', '#2E8054', '#4EA573', '#84C69B', '#B4DFC2', '#D9EFE0'];

export default function Analytics() {
  const { inventoryVersion } = useInventory();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsService.fetchInventoryOverview();
      setData(res);
    } catch (err) {
      toast.error(err.message || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [inventoryVersion, toast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="h-24 bg-white rounded-2xl border border-gray-200 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white rounded-2xl border border-gray-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const stats = [
    { label: 'Total Products', value: data.totalProducts, icon: Package, color: 'text-[#174C35] bg-[#E8F4EC]' },
    { label: 'Total Categories', value: data.totalCategories, icon: Layers, color: 'text-[#174C35] bg-[#E8F4EC]' },
    { label: 'Total Stock Units', value: data.totalStockUnits, icon: Boxes, color: 'text-[#2E8054] bg-[#E8F4EC]' },
    { label: 'Low Stock Products', value: data.lowStockCount, icon: AlertTriangle, color: 'text-amber-600 bg-amber-50' },
    { label: 'Out of Stock', value: data.outOfStockCount, icon: PackageX, color: 'text-red-600 bg-red-50' },
    { label: 'Expiring Soon (≤90d)', value: data.expiringSoonCount, icon: CalendarClock, color: 'text-amber-700 bg-amber-50' },
    { label: 'Total Sales', value: data.totalSales, icon: ReceiptText, color: 'text-[#174C35] bg-[#E8F4EC]' },
    { label: 'Total Revenue', value: formatCurrency(data.totalRevenue), icon: IndianRupee, color: 'text-[#2E8054] bg-[#E8F4EC]' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
        <h1 className="text-2xl font-bold text-[#202A25]">Dashboard Analytics</h1>
        <p className="text-sm text-[#7B8580] mt-1">
          Live pharmacy metrics, sales performance, and inventory distribution computed from Supabase records.
        </p>
      </div>

      {/* 8 Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#7B8580]">{s.label}</span>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${s.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-[#202A25] mt-2 tabular-nums">{s.value}</div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
          <h3 className="text-base font-semibold text-[#202A25] mb-4">Monthly Revenue Overview</h3>
          {data.monthlySales.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[#7B8580]">
              Record sales to view monthly revenue trends.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlySales}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Bar dataKey="revenue" name="Revenue" fill="#2E8054" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
          <h3 className="text-base font-semibold text-[#202A25] mb-4">Category-wise Product Distribution</h3>
          {data.categoryDistribution.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[#7B8580]">
              Add products across categories to view distribution.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.categoryDistribution}
                    dataKey="products"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label={({ name, products }) => `${name} (${products})`}
                  >
                    {data.categoryDistribution.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Top Selling & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
          <h3 className="text-base font-semibold text-[#202A25] mb-3">Top Selling Products</h3>
          {data.topSellingProducts.length === 0 ? (
            <p className="text-sm text-[#7B8580]">No sales recorded yet.</p>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topSellingProducts} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="quantity" name="Units Sold" fill="#174C35" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#202A25]">Recent Sales & Alerts</h3>
            <Link to="/expiry" className="text-xs font-semibold text-[#2E8054] hover:underline">
              Expiry Alerts &rarr;
            </Link>
          </div>
          <div className="space-y-2">
            {data.recentSales.slice(0, 4).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAF9] text-xs"
              >
                <div>
                  <span className="font-semibold text-[#202A25]">{s.invoice_number}</span>
                  <span className="text-[#7B8580] ml-2">{formatDateTime(s.sale_date)}</span>
                </div>
                <span className="font-bold text-[#174C35]">{formatCurrency(s.total_amount)}</span>
              </div>
            ))}
            {data.lowStockAlerts.slice(0, 3).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50 border border-amber-100 text-xs"
              >
                <span className="font-medium text-amber-900">Low Stock: {p.name}</span>
                <span className="font-bold text-amber-700">{p.available_stock} left</span>
              </div>
            ))}
            {data.expiringAlerts.slice(0, 3).map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-red-50 border border-red-100 text-xs"
              >
                <span className="font-medium text-red-900">
                  Expiring: {b.product_name} ({b.batch_number})
                </span>
                <span className="font-bold text-red-700">{formatDate(b.expiry_date)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
