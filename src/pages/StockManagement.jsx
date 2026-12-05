import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Boxes, CalendarClock, History, PackageX, SlidersHorizontal } from 'lucide-react';
import { productService } from '../services/productService';
import { batchService } from '../services/batchService';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { daysUntil, formatDateTime } from '../utils/formatters';
import StockStatusBadge from '../components/common/StockStatusBadge';
import { StockAdjustmentModal } from '../components/batches/BatchModal';

export default function StockManagement() {
  const { inventoryVersion } = useInventory();
  const toast = useToast();

  const [tab, setTab] = useState('levels'); // 'levels' | 'movements'
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [products, setProducts] = useState([]);
  const [batches, setBatches] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adjustTarget, setAdjustTarget] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, allBatches, moveList] = await Promise.all([
        productService.fetchProducts({ page: 1, pageSize: 500 }),
        batchService.fetchAllBatchesWithProduct(),
        batchService.fetchStockMovements({ limit: 150 }),
      ]);
      setProducts(prodRes.data);
      setBatches(allBatches);
      setMovements(moveList);
    } catch (err) {
      toast.error(err.message || 'Failed to load stock data');
    } finally {
      setLoading(false);
    }
  }, [inventoryVersion, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalStockUnits = batches.reduce((sum, b) => sum + Number(b.quantity || 0), 0);
  const availableStockUnits = batches
    .filter((b) => {
      const d = daysUntil(b.expiry_date);
      return d !== null && d >= 0;
    })
    .reduce((sum, b) => sum + Number(b.quantity || 0), 0);
  const lowStockCount = products.filter(
    (p) => p.available_stock > 0 && p.available_stock <= p.minimum_stock_level
  ).length;
  const outOfStockCount = products.filter((p) => p.available_stock <= 0).length;
  const expiredBatchesCount = batches.filter((b) => {
    const d = daysUntil(b.expiry_date);
    return b.quantity > 0 && d !== null && d < 0;
  }).length;
  const expiringSoonCount = batches.filter((b) => {
    const d = daysUntil(b.expiry_date);
    return b.quantity > 0 && d !== null && d >= 0 && d <= 90;
  }).length;

  const filteredProducts = products.filter((p) => {
    if (statusFilter === 'IN_STOCK') return p.available_stock > p.minimum_stock_level;
    if (statusFilter === 'LOW_STOCK') return p.available_stock > 0 && p.available_stock <= p.minimum_stock_level;
    if (statusFilter === 'OUT_OF_STOCK') return p.available_stock <= 0;
    return true;
  });

  const handleQuickAdjust = (product) => {
    const prodBatches = batches.filter((b) => b.product_id === product.id);
    if (prodBatches.length === 0) {
      toast.info(`No batches exist for "${product.name}". Open product details to add a batch first.`);
      return;
    }
    setAdjustTarget(prodBatches[0]);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#202A25]">Stock Management</h1>
          <p className="text-sm text-[#7B8580] mt-1">
            Monitor batch-calculated stock availability, adjust inventory, and review movement history.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[#F8FAF9] p-1 rounded-xl border border-gray-200">
          <button
            type="button"
            onClick={() => setTab('levels')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'levels' ? 'bg-[#174C35] text-white' : 'text-[#202A25] hover:bg-white'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            Stock Levels
          </button>
          <button
            type="button"
            onClick={() => setTab('movements')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'movements' ? 'bg-[#174C35] text-white' : 'text-[#202A25] hover:bg-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Movement History ({movements.length})
          </button>
        </div>
      </div>

      {/* 6 Stock Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <span className="text-[11px] font-semibold uppercase text-[#7B8580]">Total Stock</span>
          <div className="text-xl font-bold text-[#202A25] mt-1 tabular-nums">{totalStockUnits}</div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <span className="text-[11px] font-semibold uppercase text-[#7B8580]">Available Stock</span>
          <div className="text-xl font-bold text-[#2E8054] mt-1 tabular-nums">{availableStockUnits}</div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <span className="text-[11px] font-semibold uppercase text-[#7B8580] flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Low Stock
          </span>
          <div className="text-xl font-bold text-amber-600 mt-1 tabular-nums">{lowStockCount}</div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <span className="text-[11px] font-semibold uppercase text-[#7B8580] flex items-center gap-1">
            <PackageX className="w-3.5 h-3.5 text-red-500" /> Out of Stock
          </span>
          <div className="text-xl font-bold text-red-600 mt-1 tabular-nums">{outOfStockCount}</div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <span className="text-[11px] font-semibold uppercase text-[#7B8580]">Expired Batches</span>
          <div className="text-xl font-bold text-red-700 mt-1 tabular-nums">{expiredBatchesCount}</div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <span className="text-[11px] font-semibold uppercase text-[#7B8580] flex items-center gap-1">
            <CalendarClock className="w-3.5 h-3.5 text-amber-500" /> Expiring ≤90d
          </span>
          <div className="text-xl font-bold text-amber-700 mt-1 tabular-nums">{expiringSoonCount}</div>
        </div>
      </div>

      {tab === 'levels' ? (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'ALL', label: `All (${products.length})` },
                { key: 'IN_STOCK', label: 'In Stock' },
                { key: 'LOW_STOCK', label: `Low Stock (${lowStockCount})` },
                { key: 'OUT_OF_STOCK', label: `Out of Stock (${outOfStockCount})` },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setStatusFilter(item.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    statusFilter === item.key
                      ? 'bg-[#174C35] text-white'
                      : 'bg-[#F8FAF9] text-[#202A25] hover:bg-[#E8F4EC]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-[#7B8580]">Loading stock levels...</div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#7B8580]">No products match this stock status.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAF9] border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-[#7B8580]">
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Available</th>
                    <th className="py-3 px-4 text-right">Min Level</th>
                    <th className="py-3 px-4 text-right">Batches</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F8FAF9]/60">
                      <td className="py-3 px-4">
                        <Link to={`/products/${p.id}`} className="font-semibold text-[#202A25] hover:text-[#2E8054]">
                          {p.name}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#7B8580]">
                        {p.category_name} › {p.subcategory_name}
                      </td>
                      <td className="py-3 px-4 text-right font-bold tabular-nums">
                        {p.available_stock} {p.unit_type}
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-[#7B8580] tabular-nums">
                        {p.minimum_stock_level}
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-[#7B8580] tabular-nums">
                        {p.batch_count}
                      </td>
                      <td className="py-3 px-4">
                        <StockStatusBadge
                          availableStock={p.available_stock}
                          minStockLevel={p.minimum_stock_level}
                          nearestExpiryDate={p.nearest_expiry_date}
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleQuickAdjust(p)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#E8F4EC] text-[#174C35] hover:bg-[#d5ebd9]"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          Adjust
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          {movements.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#7B8580]">No stock movements recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAF9] border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-[#7B8580]">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Batch #</th>
                    <th className="py-3 px-4">Movement</th>
                    <th className="py-3 px-4 text-right">Qty Change</th>
                    <th className="py-3 px-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="py-3 px-4 text-xs text-[#7B8580] whitespace-nowrap">
                        {formatDateTime(m.created_at)}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#202A25]">{m.product_name}</td>
                      <td className="py-3 px-4 text-xs text-[#7B8580]">{m.batch_number}</td>
                      <td className="py-3 px-4 text-xs font-semibold text-[#174C35]">{m.movement_type}</td>
                      <td
                        className={`py-3 px-4 text-right font-bold tabular-nums ${
                          m.quantity_change >= 0 ? 'text-[#2E8054]' : 'text-red-600'
                        }`}
                      >
                        {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#7B8580]">{m.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <StockAdjustmentModal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        batch={adjustTarget}
      />
    </div>
  );
}
