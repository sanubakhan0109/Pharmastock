import { Edit2, SlidersHorizontal } from 'lucide-react';
import { formatCurrency, formatDate, getExpiryStatus } from '../../utils/formatters';

export default function BatchTable({ batches, onEditBatch, onAdjustStock }) {
  if (!batches || batches.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-[#7B8580] bg-[#F8FAF9] rounded-xl border border-dashed border-gray-200">
        No batches recorded for this product yet. Click &ldquo;Add Batch&rdquo; or record a Purchase to add stock.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-[#F8FAF9] border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-[#7B8580]">
            <th className="py-3 px-4">Batch #</th>
            <th className="py-3 px-4">Supplier</th>
            <th className="py-3 px-4">Mfg Date</th>
            <th className="py-3 px-4">Expiry Date</th>
            <th className="py-3 px-4 text-right">Quantity</th>
            <th className="py-3 px-4 text-right">Purchase Price</th>
            <th className="py-3 px-4 text-right">Selling Price</th>
            <th className="py-3 px-4">Status</th>
            <th className="py-3 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 text-sm bg-white">
          {batches.map((b) => {
            const exp = getExpiryStatus(b.expiry_date);
            return (
              <tr key={b.id} className="hover:bg-[#F8FAF9]/70">
                <td className="py-3 px-4 font-semibold text-[#202A25]">{b.batch_number}</td>
                <td className="py-3 px-4 text-[#7B8580] text-xs">{b.supplier_name || '—'}</td>
                <td className="py-3 px-4 text-xs text-[#7B8580]">{formatDate(b.manufacturing_date)}</td>
                <td className="py-3 px-4 text-xs font-medium text-[#202A25]">{formatDate(b.expiry_date)}</td>
                <td className="py-3 px-4 text-right font-bold tabular-nums">{b.quantity}</td>
                <td className="py-3 px-4 text-right tabular-nums text-[#7B8580]">
                  {formatCurrency(b.purchase_price)}
                </td>
                <td className="py-3 px-4 text-right tabular-nums font-medium">
                  {formatCurrency(b.selling_price)}
                </td>
                <td className="py-3 px-4">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${exp.badgeClass}`}
                  >
                    {exp.label}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-1">
                    {onAdjustStock && (
                      <button
                        type="button"
                        onClick={() => onAdjustStock(b)}
                        title="Adjust Stock"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[#174C35] bg-[#E8F4EC] hover:bg-[#d5ebd9] transition-colors"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Adjust
                      </button>
                    )}
                    {onEditBatch && (
                      <button
                        type="button"
                        onClick={() => onEditBatch(b)}
                        title="Edit Batch"
                        className="p-1.5 rounded-lg text-[#7B8580] hover:text-[#2E8054] hover:bg-gray-100"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
