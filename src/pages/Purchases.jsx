import { useCallback, useEffect, useState } from 'react';
import { Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { purchaseService } from '../services/purchaseService';
import { supplierService } from '../services/supplierService';
import { productService } from '../services/productService';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, todayISO } from '../utils/formatters';
import Modal from '../components/common/Modal';

const emptyLineItem = () => ({
  product_id: '',
  batch_number: '',
  manufacturing_date: '',
  expiry_date: '',
  quantity: '10',
  purchase_price: '0',
  selling_price: '0',
});

export default function Purchases() {
  const { inventoryVersion, notifyInventoryChanged } = useInventory();
  const toast = useToast();

  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([emptyLineItem()]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [purList, supList, prodRes] = await Promise.all([
        purchaseService.fetchPurchases(),
        supplierService.fetchSuppliers(),
        productService.fetchProducts({ page: 1, pageSize: 500 }),
      ]);
      setPurchases(purList);
      setSuppliers(supList);
      setProducts(prodRes.data);
    } catch (err) {
      toast.error(err.message || 'Failed to load purchases');
    } finally {
      setLoading(false);
    }
  }, [inventoryVersion, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNewPurchase = () => {
    setSupplierId(suppliers[0]?.id || '');
    setInvoiceNumber(`PUR-${Date.now().toString().slice(-6)}`);
    setPurchaseDate(todayISO());
    setNotes('');
    setItems([emptyLineItem()]);
    setError('');
    setModalOpen(true);
  };

  const updateLine = (index, field, value) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        if (field === 'product_id') {
          const prod = products.find((p) => p.id === value);
          return {
            ...item,
            product_id: value,
            purchase_price: prod ? String(prod.purchase_price) : item.purchase_price,
            selling_price: prod ? String(prod.selling_price) : item.selling_price,
          };
        }
        return { ...item, [field]: value };
      })
    );
  };

  const grandTotal = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.purchase_price || 0),
    0
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!supplierId) return setError('Please select a supplier (add one in Suppliers page first if empty).');
    if (!invoiceNumber.trim()) return setError('Invoice number is required.');
    for (const [i, item] of items.entries()) {
      if (!item.product_id) return setError(`Select a product for row ${i + 1}.`);
      if (!item.batch_number.trim()) return setError(`Enter a batch number for row ${i + 1}.`);
      if (!item.expiry_date) return setError(`Enter an expiry date for row ${i + 1}.`);
      if (Number(item.quantity) <= 0) return setError(`Quantity must be > 0 for row ${i + 1}.`);
    }

    setSubmitting(true);
    try {
      await purchaseService.recordPurchase({
        supplier_id: supplierId,
        invoice_number: invoiceNumber,
        purchase_date: purchaseDate,
        notes,
        items: items.map((it) => ({
          ...it,
          quantity: Number(it.quantity),
          purchase_price: Number(it.purchase_price),
          selling_price: Number(it.selling_price),
        })),
      });
      toast.success(`Recorded purchase invoice #${invoiceNumber}`);
      setModalOpen(false);
      await notifyInventoryChanged();
    } catch (err) {
      setError(err.message || 'Failed to record purchase');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-[#202A25]">Purchase Management</h1>
          <p className="text-sm text-[#7B8580] mt-1">
            Record incoming stock invoices atomically—automatically creating batches and stock movements.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewPurchase}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Record Purchase
        </button>
      </div>

      {/* Purchase History */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#7B8580]">Loading purchases...</div>
        ) : purchases.length === 0 ? (
          <div className="p-10 text-center">
            <ShoppingCart className="w-10 h-10 text-[#2E8054] mx-auto mb-2 opacity-70" />
            <h3 className="text-base font-semibold text-[#202A25]">No purchases recorded yet</h3>
            <p className="text-sm text-[#7B8580] mt-1">
              Click &ldquo;Record Purchase&rdquo; to restock products from a supplier.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {purchases.map((p) => (
              <div key={p.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-base font-bold text-[#202A25]">{p.invoice_number}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E8F4EC] text-[#174C35] text-xs font-semibold">
                        {p.supplier_name}
                      </span>
                    </div>
                    <p className="text-xs text-[#7B8580] mt-0.5">
                      Date: {formatDate(p.purchase_date)} {p.notes ? `• ${p.notes}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[#7B8580]">Total Amount</div>
                    <div className="text-lg font-bold text-[#174C35]">{formatCurrency(p.total_amount)}</div>
                  </div>
                </div>

                {p.items?.length > 0 && (
                  <div className="rounded-xl border border-gray-100 bg-[#F8FAF9] overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-[#7B8580] border-b border-gray-200">
                          <th className="py-2 px-3">Product</th>
                          <th className="py-2 px-3">Batch #</th>
                          <th className="py-2 px-3 text-right">Qty</th>
                          <th className="py-2 px-3 text-right">Unit Cost</th>
                          <th className="py-2 px-3 text-right">Line Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {p.items.map((it) => (
                          <tr key={it.id}>
                            <td className="py-2 px-3 font-medium text-[#202A25]">{it.product_name}</td>
                            <td className="py-2 px-3 text-[#7B8580]">{it.batch_number}</td>
                            <td className="py-2 px-3 text-right font-semibold">{it.quantity}</td>
                            <td className="py-2 px-3 text-right">{formatCurrency(it.purchase_price)}</td>
                            <td className="py-2 px-3 text-right font-semibold">{formatCurrency(it.total_price)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Record Purchase Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Stock Purchase"
        subtitle="Batches and stock movements are created atomically on save."
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#202A25] mb-1">
                Supplier <span className="text-red-500">*</span>
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
                required
              >
                <option value="">Select Supplier...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.supplier_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202A25] mb-1">
                Invoice Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202A25] mb-1">Purchase Date</label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm"
                required
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#174C35]">Purchase Items</h4>
              <button
                type="button"
                onClick={() => setItems((prev) => [...prev, emptyLineItem()])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E8054] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Row
              </button>
            </div>

            {items.map((item, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl border border-gray-200 bg-[#F8FAF9] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-[#7B8580] mb-1">Product</label>
                  <select
                    value={item.product_id}
                    onChange={(e) => updateLine(idx, 'product_id', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-gray-200 bg-white text-xs"
                    required
                  >
                    <option value="">Select product...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#7B8580] mb-1">Batch #</label>
                  <input
                    type="text"
                    value={item.batch_number}
                    onChange={(e) => updateLine(idx, 'batch_number', e.target.value)}
                    placeholder="B201"
                    className="w-full px-2.5 py-2 rounded-lg border border-gray-200 bg-white text-xs"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#7B8580] mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={item.expiry_date}
                    onChange={(e) => updateLine(idx, 'expiry_date', e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-gray-200 bg-white text-xs"
                    required
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-semibold text-[#7B8580] mb-1">Qty</label>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => updateLine(idx, 'quantity', e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-gray-200 bg-white text-xs"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#7B8580] mb-1">Buy Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.purchase_price}
                    onChange={(e) => updateLine(idx, 'purchase_price', e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-gray-200 bg-white text-xs"
                    required
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-semibold text-[#7B8580] mb-1">Sell (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.selling_price}
                    onChange={(e) => updateLine(idx, 'selling_price', e.target.value)}
                    className="w-full px-2 py-2 rounded-lg border border-gray-200 bg-white text-xs"
                    required
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 rounded-lg text-red-500 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-gray-100">
            <div>
              <span className="text-xs text-[#7B8580]">Total Purchase Amount</span>
              <div className="text-xl font-bold text-[#174C35]">{formatCurrency(grandTotal)}</div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold"
              >
                {submitting ? 'Saving...' : 'Complete Purchase'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
