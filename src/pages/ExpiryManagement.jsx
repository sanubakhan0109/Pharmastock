import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertOctagon, CalendarClock, Trash2 } from 'lucide-react';
import { batchService } from '../services/batchService';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { daysUntil, formatDate, getExpiryStatus } from '../utils/formatters';
import ConfirmationDialog from '../components/common/ConfirmationDialog';

export default function ExpiryManagement() {
  const { inventoryVersion, notifyInventoryChanged } = useInventory();
  const toast = useToast();

  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [windowFilter, setWindowFilter] = useState('ALL_ALERTS'); // 'EXPIRED' | '30' | '60' | '90' | 'ALL_ALERTS'
  const [writeOffTarget, setWriteOffTarget] = useState(null);
  const [processing, setProcessing] = useState(false);

  const loadBatches = useCallback(async () => {
    setLoading(true);
    try {
      const list = await batchService.fetchAllBatchesWithProduct();
      setBatches(list.filter((b) => Number(b.quantity) > 0));
    } catch (err) {
      toast.error(err.message || 'Failed to load expiry data');
    } finally {
      setLoading(false);
    }
  }, [inventoryVersion, toast]);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  const buckets = useMemo(() => {
    const expired = [];
    const within30 = [];
    const within60 = [];
    const within90 = [];
    for (const b of batches) {
      const d = daysUntil(b.expiry_date);
      if (d === null) continue;
      if (d < 0) expired.push(b);
      else if (d <= 30) within30.push(b);
      else if (d <= 60) within60.push(b);
      else if (d <= 90) within90.push(b);
    }
    return { expired, within30, within60, within90 };
  }, [batches]);

  const displayedBatches = useMemo(() => {
    switch (windowFilter) {
      case 'EXPIRED':
        return buckets.expired;
      case '30':
        return buckets.within30;
      case '60':
        return [...buckets.within30, ...buckets.within60];
      case '90':
        return [...buckets.within30, ...buckets.within60, ...buckets.within90];
      default:
        return [...buckets.expired, ...buckets.within30, ...buckets.within60, ...buckets.within90];
    }
  }, [buckets, windowFilter]);

  const handleWriteOffExpired = async () => {
    if (!writeOffTarget) return;
    setProcessing(true);
    try {
      await batchService.adjustBatchStock({
        batch_id: writeOffTarget.id,
        movement_type: 'Stock Removed',
        quantity_change: -writeOffTarget.quantity,
        notes: 'Expired batch removed from active inventory',
      });
      toast.success(`Removed expired batch ${writeOffTarget.batch_number}`);
      setWriteOffTarget(null);
      await notifyInventoryChanged();
    } catch (err) {
      toast.error(err.message || 'Failed to write off batch');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#202A25]">Expiry Management</h1>
            <p className="text-sm text-[#7B8580] mt-1">
              Track batches expiring within 30, 60, and 90 days. Expired batches are automatically blocked from sales.
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            <AlertOctagon className="w-4 h-4" />
            Expired stock cannot be billed
          </div>
        </div>
      </div>

      {/* Summary Window Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setWindowFilter('EXPIRED')}
          className={`text-left p-5 rounded-2xl border transition-all ${
            windowFilter === 'EXPIRED'
              ? 'bg-red-50 border-red-400 ring-2 ring-red-200'
              : 'bg-white border-gray-200 hover:border-red-300'
          }`}
        >
          <div className="text-xs font-semibold uppercase text-red-700">Already Expired</div>
          <div className="text-2xl font-bold text-red-800 mt-1 tabular-nums">{buckets.expired.length}</div>
          <p className="text-xs text-red-600 mt-0.5">Blocked from sale</p>
        </button>

        <button
          type="button"
          onClick={() => setWindowFilter('30')}
          className={`text-left p-5 rounded-2xl border transition-all ${
            windowFilter === '30'
              ? 'bg-red-50 border-red-400 ring-2 ring-red-200'
              : 'bg-white border-gray-200 hover:border-red-300'
          }`}
        >
          <div className="text-xs font-semibold uppercase text-red-600">Expiring ≤ 30 Days</div>
          <div className="text-2xl font-bold text-[#202A25] mt-1 tabular-nums">{buckets.within30.length}</div>
          <p className="text-xs text-[#7B8580] mt-0.5">Critical priority</p>
        </button>

        <button
          type="button"
          onClick={() => setWindowFilter('60')}
          className={`text-left p-5 rounded-2xl border transition-all ${
            windowFilter === '60'
              ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-200'
              : 'bg-white border-gray-200 hover:border-amber-300'
          }`}
        >
          <div className="text-xs font-semibold uppercase text-amber-700">Expiring ≤ 60 Days</div>
          <div className="text-2xl font-bold text-[#202A25] mt-1 tabular-nums">
            {buckets.within30.length + buckets.within60.length}
          </div>
          <p className="text-xs text-[#7B8580] mt-0.5">Discount or return soon</p>
        </button>

        <button
          type="button"
          onClick={() => setWindowFilter('90')}
          className={`text-left p-5 rounded-2xl border transition-all ${
            windowFilter === '90'
              ? 'bg-yellow-50 border-yellow-400 ring-2 ring-yellow-200'
              : 'bg-white border-gray-200 hover:border-yellow-300'
          }`}
        >
          <div className="text-xs font-semibold uppercase text-yellow-700">Expiring ≤ 90 Days</div>
          <div className="text-2xl font-bold text-[#202A25] mt-1 tabular-nums">
            {buckets.within30.length + buckets.within60.length + buckets.within90.length}
          </div>
          <p className="text-xs text-[#7B8580] mt-0.5">Upcoming quarterly watch</p>
        </button>
      </div>

      {/* Filter Bar + Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#202A25]">
            <CalendarClock className="w-4 h-4 text-[#2E8054]" />
            <span>
              {windowFilter === 'ALL_ALERTS'
                ? 'All Expiring & Expired Batches'
                : windowFilter === 'EXPIRED'
                  ? 'Already Expired Batches'
                  : `Expiring within ${windowFilter} days`}
            </span>
          </div>
          {windowFilter !== 'ALL_ALERTS' && (
            <button
              type="button"
              onClick={() => setWindowFilter('ALL_ALERTS')}
              className="text-xs font-semibold text-[#2E8054] hover:underline"
            >
              Show All Alerts
            </button>
          )}
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#7B8580]">Loading expiry alerts...</div>
        ) : displayedBatches.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#7B8580]">
            No batches in this expiry window. Your shelf inventory is in good health!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAF9] border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-[#7B8580]">
                  <th className="py-3 px-4">Product Name</th>
                  <th className="py-3 px-4">Batch #</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Available Qty</th>
                  <th className="py-3 px-4">Expiry Date</th>
                  <th className="py-3 px-4">Days Remaining</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {displayedBatches.map((b) => {
                  const exp = getExpiryStatus(b.expiry_date);
                  return (
                    <tr key={b.id} className="hover:bg-[#F8FAF9]/60">
                      <td className="py-3 px-4">
                        <Link
                          to={`/products/${b.product_id}`}
                          className="font-semibold text-[#202A25] hover:text-[#2E8054]"
                        >
                          {b.product_name}
                        </Link>
                      </td>
                      <td className="py-3 px-4 font-medium">{b.batch_number}</td>
                      <td className="py-3 px-4 text-xs text-[#7B8580]">{b.category_name || '—'}</td>
                      <td className="py-3 px-4 text-right font-bold tabular-nums">
                        {b.quantity} {b.unit_type}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium">{formatDate(b.expiry_date)}</td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        {exp.days < 0 ? (
                          <span className="text-red-700">{Math.abs(exp.days)} days overdue</span>
                        ) : (
                          <span>{exp.days} days</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${exp.badgeClass}`}
                        >
                          {exp.key === 'EXPIRED' ? 'Expired' : 'Expiring Soon'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {exp.key === 'EXPIRED' ? (
                          <button
                            type="button"
                            onClick={() => setWriteOffTarget(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-red-50 text-red-700 hover:bg-red-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Write Off
                          </button>
                        ) : (
                          <Link
                            to={`/products/${b.product_id}`}
                            className="text-xs font-medium text-[#2E8054] hover:underline"
                          >
                            Inspect Batch
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmationDialog
        open={Boolean(writeOffTarget)}
        title="Write Off Expired Batch"
        message={`Remove all ${writeOffTarget?.quantity} expired units from batch "${writeOffTarget?.batch_number}" (${writeOffTarget?.product_name}) and log a "Stock Removed" audit movement?`}
        confirmLabel="Remove Expired Stock"
        loading={processing}
        onConfirm={handleWriteOffExpired}
        onCancel={() => setWriteOffTarget(null)}
      />
    </div>
  );
}
