import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import { batchService } from '../../services/batchService';
import { supplierService } from '../../services/supplierService';
import { useInventory } from '../../context/InventoryContext';
import { useToast } from '../../context/ToastContext';

export function BatchFormModal({ open, onClose, productId, editingBatch = null, defaultPrices = {} }) {
  const { notifyInventoryChanged } = useInventory();
  const toast = useToast();

  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState({
    batch_number: '',
    manufacturing_date: '',
    expiry_date: '',
    quantity: '0',
    purchase_price: '',
    selling_price: '',
    supplier_id: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    supplierService.fetchSuppliers().then(setSuppliers).catch(() => {});
    setError('');
    if (editingBatch) {
      setForm({
        batch_number: editingBatch.batch_number || '',
        manufacturing_date: editingBatch.manufacturing_date || '',
        expiry_date: editingBatch.expiry_date || '',
        quantity: String(editingBatch.quantity ?? 0),
        purchase_price: String(editingBatch.purchase_price ?? 0),
        selling_price: String(editingBatch.selling_price ?? 0),
        supplier_id: editingBatch.supplier_id || '',
      });
    } else {
      setForm({
        batch_number: '',
        manufacturing_date: '',
        expiry_date: '',
        quantity: '0',
        purchase_price: String(defaultPrices.purchase_price ?? ''),
        selling_price: String(defaultPrices.selling_price ?? ''),
        supplier_id: '',
      });
    }
  }, [open, editingBatch, defaultPrices]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.batch_number.trim()) return setError('Batch number is required');
    if (!form.expiry_date) return setError('Expiry date is required');
    if (form.manufacturing_date && form.expiry_date < form.manufacturing_date) {
      return setError('Expiry date cannot precede manufacturing date');
    }

    setSubmitting(true);
    try {
      if (editingBatch) {
        await batchService.updateBatch(editingBatch.id, form);
        toast.success(`Updated batch ${form.batch_number}`);
      } else {
        await batchService.addBatch({ ...form, product_id: productId });
        toast.success(`Added batch ${form.batch_number}`);
      }
      await notifyInventoryChanged();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save batch');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingBatch ? `Edit Batch ${editingBatch.batch_number}` : 'Add New Batch'}
      subtitle="Track expiry dates, prices, and quantities independently per batch."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">
              Batch Number <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.batch_number}
              onChange={(e) => setForm({ ...form, batch_number: e.target.value })}
              placeholder="e.g. B102"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
              required
            />
          </div>

          {!editingBatch && (
            <div>
              <label className="block text-xs font-semibold text-[#202A25] mb-1">Initial Quantity</label>
              <input
                type="number"
                min="0"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Manufacturing Date</label>
            <input
              type="date"
              value={form.manufacturing_date}
              onChange={(e) => setForm({ ...form, manufacturing_date: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">
              Expiry Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={form.expiry_date}
              onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Purchase Price (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.purchase_price}
              onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Selling Price (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.selling_price}
              onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Supplier (optional)</label>
            <select
              value={form.supplier_id}
              onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
            >
              <option value="">No supplier selected</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.supplier_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-[#202A25] hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold disabled:opacity-50"
          >
            {submitting ? 'Saving...' : editingBatch ? 'Save Batch' : 'Create Batch'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function StockAdjustmentModal({ open, onClose, batch }) {
  const { notifyInventoryChanged } = useInventory();
  const toast = useToast();

  const [movementType, setMovementType] = useState('Stock Adjusted');
  const [direction, setDirection] = useState('add');
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setMovementType('Stock Adjusted');
      setDirection('add');
      setQuantity('1');
      setNotes('');
      setError('');
    }
  }, [open, batch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!batch) return;
    const qty = Number(quantity);
    if (!qty || qty <= 0) return setError('Quantity must be greater than zero');

    const delta = direction === 'add' ? qty : -qty;
    setSubmitting(true);
    setError('');
    try {
      await batchService.adjustBatchStock({
        batch_id: batch.id,
        movement_type: movementType,
        quantity_change: delta,
        notes,
      });
      toast.success(`Adjusted batch ${batch.batch_number} by ${delta > 0 ? `+${delta}` : delta}`);
      await notifyInventoryChanged();
      onClose();
    } catch (err) {
      setError(err.message || 'Adjustment failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Adjust Stock — Batch ${batch?.batch_number || ''}`}
      subtitle={`Current batch quantity: ${batch?.quantity ?? 0}`}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#202A25] mb-1">Movement Type</label>
          <select
            value={movementType}
            onChange={(e) => {
              const val = e.target.value;
              setMovementType(val);
              if (val === 'Stock Added' || val === 'Stock Returned') setDirection('add');
              if (val === 'Stock Removed') setDirection('remove');
            }}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
          >
            <option value="Stock Adjusted">Stock Adjusted</option>
            <option value="Stock Added">Stock Added</option>
            <option value="Stock Returned">Stock Returned</option>
            <option value="Stock Removed">Stock Removed (Damaged / Expired)</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Action</label>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
            >
              <option value="add">Increase (+)</option>
              <option value="remove">Decrease (-)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Quantity</label>
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#202A25] mb-1">Reason / Notes</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Physical stock count reconciliation"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
          />
        </div>

        <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-[#202A25] hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold disabled:opacity-50"
          >
            {submitting ? 'Updating...' : 'Apply Adjustment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
