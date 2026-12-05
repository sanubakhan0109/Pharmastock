import { useCallback, useEffect, useState } from 'react';
import { History, Minus, Plus, Printer, ReceiptText, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { productService } from '../services/productService';
import { salesService } from '../services/salesService';
import { useInventory } from '../context/InventoryContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import Modal from '../components/common/Modal';

export default function Sales() {
  const { inventoryVersion, notifyInventoryChanged } = useInventory();
  const { profile } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('pos'); // 'pos' | 'history'
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState([]);
  const [salesHistory, setSalesHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [processing, setProcessing] = useState(false);

  const [invoiceSale, setInvoiceSale] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, salesList] = await Promise.all([
        productService.fetchProducts({ page: 1, pageSize: 500 }),
        salesService.fetchSales(100),
      ]);
      setProducts(prodRes.data);
      setSalesHistory(salesList);
    } catch (err) {
      toast.error(err.message || 'Failed to load sales module');
    } finally {
      setLoading(false);
    }
  }, [inventoryVersion, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return p.available_stock > 0;
    return (
      p.name?.toLowerCase().includes(q) ||
      p.brand?.toLowerCase().includes(q) ||
      p.generic_name?.toLowerCase().includes(q)
    );
  });

  const addToCart = (product) => {
    if (product.available_stock <= 0) {
      toast.error(`"${product.name}" has no active non-expired stock available.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.product_id === product.id);
      if (existing) {
        if (existing.quantity >= product.available_stock) {
          toast.info(`Maximum available active stock (${product.available_stock}) reached.`);
          return prev;
        }
        return prev.map((c) =>
          c.product_id === product.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          unit_type: product.unit_type,
          selling_price: Number(product.selling_price || 0),
          max_stock: product.available_stock,
          quantity: 1,
        },
      ];
    });
  };

  const updateCartQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product_id !== productId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty > item.max_stock) {
            toast.info(`Only ${item.max_stock} non-expired units available.`);
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const subtotal = cart.reduce((sum, item) => sum + item.quantity * item.selling_price, 0);
  const discAmount = Math.max(0, Number(discount || 0));
  const finalTotal = Math.max(0, subtotal - discAmount);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return toast.error('Add at least one item to the cart.');
    if (discAmount > subtotal) return toast.error('Discount cannot exceed subtotal.');

    setProcessing(true);
    try {
      const sale = await salesService.processSaleFefo({
        customer_name: customerName,
        customer_phone: customerPhone,
        discount: discAmount,
        payment_method: paymentMethod,
        items: cart.map((c) => ({
          product_id: c.product_id,
          quantity: c.quantity,
          selling_price: c.selling_price,
        })),
      });
      toast.success(`Sale completed! Invoice #${sale.invoice_number}`);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscount('0');
      setInvoiceSale(sale);
      await notifyInventoryChanged();
    } catch (err) {
      toast.error(err.message || 'Failed to complete sale');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-[#202A25]">Sales & Billing</h1>
          <p className="text-sm text-[#7B8580] mt-1">
            FEFO (First Expiry, First Out) billing—expired batches are automatically excluded.
          </p>
        </div>
        <div className="flex items-center gap-1.5 bg-[#F8FAF9] p-1 rounded-xl border border-gray-200">
          <button
            type="button"
            onClick={() => setTab('pos')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold ${
              tab === 'pos' ? 'bg-[#174C35] text-white' : 'text-[#202A25]'
            }`}
          >
            <ReceiptText className="w-3.5 h-3.5" />
            New Billing
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold ${
              tab === 'history' ? 'bg-[#174C35] text-white' : 'text-[#202A25]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Sales History ({salesHistory.length})
          </button>
        </div>
      </div>

      {tab === 'pos' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 no-print">
          {/* Left Product Picker */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-[#7B8580] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search available medicines & products to bill..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-[#F8FAF9] text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:bg-white"
              />
            </div>

            {loading ? (
              <div className="p-8 text-center text-sm text-[#7B8580]">Loading sellable products...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#7B8580]">
                No in-stock non-expired products available to bill.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
                {filteredProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={p.available_stock <= 0}
                    onClick={() => addToCart(p)}
                    className="p-3.5 rounded-xl border border-gray-200 hover:border-[#2E8054] hover:bg-[#E8F4EC]/40 text-left transition-all flex items-center justify-between gap-3 disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#202A25] truncate">{p.name}</div>
                      <div className="text-xs text-[#7B8580] truncate">
                        {p.brand || p.generic_name || p.category_name}
                      </div>
                      <div className="text-xs font-medium text-[#2E8054] mt-1">
                        {p.available_stock} {p.unit_type} available
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-[#174C35]">
                        {formatCurrency(p.selling_price)}
                      </div>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#2E8054]">
                        <Plus className="w-3 h-3" /> Add
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Cart & Checkout */}
          <form
            onSubmit={handleCheckout}
            className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 p-5 shadow-xs flex flex-col justify-between space-y-4"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h2 className="text-base font-semibold text-[#202A25] flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#2E8054]" />
                  Current Bill ({cart.length})
                </h2>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Clear Cart
                  </button>
                )}
              </div>

              {cart.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#7B8580]">
                  Select products on the left to add them to the bill.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {cart.map((item) => (
                    <div
                      key={item.product_id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8FAF9] border border-gray-100"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#202A25] truncate">{item.name}</div>
                        <div className="text-[11px] text-[#7B8580]">
                          {formatCurrency(item.selling_price)} / {item.unit_type}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product_id, -1)}
                          className="w-6 h-6 rounded-md bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-100"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product_id, 1)}
                          className="w-6 h-6 rounded-md bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-100"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="text-right w-20 text-xs font-bold text-[#174C35] tabular-nums">
                        {formatCurrency(item.quantity * item.selling_price)}
                      </div>
                      <button
                        type="button"
                        onClick={() => setCart((p) => p.filter((c) => c.product_id !== item.product_id))}
                        className="text-gray-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-gray-100">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer name (optional)"
                  className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                />
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#7B8580] mb-1">Discount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#7B8580] mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Credit">Credit</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-200 space-y-3">
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-[#7B8580]">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#7B8580]">
                  <span>Discount</span>
                  <span>-{formatCurrency(discAmount)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#174C35] pt-1">
                  <span>Final Total</span>
                  <span>{formatCurrency(finalTotal)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={processing || cart.length === 0}
                className="w-full py-3 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
              >
                {processing ? 'Processing FEFO Sale...' : 'Complete Sale & Generate Invoice'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden no-print">
          {salesHistory.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#7B8580]">No sales invoices recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAF9] border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-[#7B8580]">
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-4 text-right">Subtotal</th>
                    <th className="py-3 px-4 text-right">Discount</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {salesHistory.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F8FAF9]/60">
                      <td className="py-3 px-4 font-semibold text-[#174C35]">{s.invoice_number}</td>
                      <td className="py-3 px-4 text-xs text-[#7B8580]">{formatDateTime(s.sale_date)}</td>
                      <td className="py-3 px-4 text-xs">{s.customer_name || 'Walk-in Customer'}</td>
                      <td className="py-3 px-4 text-xs">{s.payment_method}</td>
                      <td className="py-3 px-4 text-right text-xs">{formatCurrency(s.subtotal)}</td>
                      <td className="py-3 px-4 text-right text-xs text-red-600">
                        -{formatCurrency(s.discount)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-[#202A25]">
                        {formatCurrency(s.total_amount)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setInvoiceSale(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8F4EC] text-[#174C35] text-xs font-medium hover:bg-[#d5ebd9]"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          View / Print
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Printable Invoice Modal */}
      <Modal
        open={Boolean(invoiceSale)}
        onClose={() => setInvoiceSale(null)}
        title={`Invoice ${invoiceSale?.invoice_number || ''}`}
        maxWidth="max-w-xl"
      >
        {invoiceSale && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-gray-200 pb-4">
              <div>
                <h3 className="text-lg font-bold text-[#174C35]">
                  {profile?.pharmacy_name || 'PharmaStock Pharmacy'}
                </h3>
                <p className="text-xs text-[#7B8580]">Tax & Retail Pharmacy Invoice</p>
              </div>
              <div className="text-right text-xs">
                <div className="font-bold text-[#202A25]">{invoiceSale.invoice_number}</div>
                <div className="text-[#7B8580]">{formatDateTime(invoiceSale.sale_date)}</div>
              </div>
            </div>

            <div className="flex justify-between text-xs text-[#7B8580]">
              <div>
                Customer:{' '}
                <span className="font-semibold text-[#202A25]">
                  {invoiceSale.customer_name || 'Walk-in Customer'}
                </span>
                {invoiceSale.customer_phone && ` (${invoiceSale.customer_phone})`}
              </div>
              <div>
                Payment: <span className="font-semibold text-[#202A25]">{invoiceSale.payment_method}</span>
              </div>
            </div>

            <table className="w-full text-left border-collapse text-xs border border-gray-200">
              <thead className="bg-[#F8FAF9] border-b border-gray-200">
                <tr>
                  <th className="py-2 px-3">Item</th>
                  <th className="py-2 px-3">Batch</th>
                  <th className="py-2 px-3 text-right">Qty</th>
                  <th className="py-2 px-3 text-right">Rate</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(invoiceSale.items || []).map((it) => (
                  <tr key={it.id}>
                    <td className="py-2 px-3 font-medium">{it.product_name}</td>
                    <td className="py-2 px-3 text-[#7B8580]">{it.batch_number}</td>
                    <td className="py-2 px-3 text-right">{it.quantity}</td>
                    <td className="py-2 px-3 text-right">{formatCurrency(it.selling_price)}</td>
                    <td className="py-2 px-3 text-right font-semibold">{formatCurrency(it.total_price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1 text-xs text-right pt-2">
              <div className="text-[#7B8580]">Subtotal: {formatCurrency(invoiceSale.subtotal)}</div>
              <div className="text-[#7B8580]">Discount: -{formatCurrency(invoiceSale.discount)}</div>
              <div className="text-base font-bold text-[#174C35]">
                Total Paid: {formatCurrency(invoiceSale.total_amount)}
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#174C35] text-white text-sm font-semibold"
              >
                <Printer className="w-4 h-4" />
                Print Invoice
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
