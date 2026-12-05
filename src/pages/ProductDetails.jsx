import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Barcode, Edit2, Layers, Package, Plus, Trash2 } from 'lucide-react';
import { productService } from '../services/productService';
import { batchService } from '../services/batchService';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import StockStatusBadge from '../components/common/StockStatusBadge';
import BatchTable from '../components/batches/BatchTable';
import { BatchFormModal, StockAdjustmentModal } from '../components/batches/BatchModal';
import AddItemModal from '../components/products/AddItemModal';
import ConfirmationDialog from '../components/common/ConfirmationDialog';

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { inventoryVersion, notifyInventoryChanged } = useInventory();

  const [product, setProduct] = useState(null);
  const [batches, setBatches] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [adjustBatch, setAdjustBatch] = useState(null);

  const loadDetails = useCallback(async () => {
    setLoading(true);
    try {
      const [prod, batchList, moveList] = await Promise.all([
        productService.fetchProductById(id),
        batchService.fetchBatchesByProduct(id),
        batchService.fetchStockMovements({ productId: id, limit: 30 }),
      ]);
      setProduct(prod);
      setBatches(batchList);
      setMovements(moveList);
    } catch (err) {
      toast.error(err.message || 'Product not found');
      navigate('/');
    } finally {
      setLoading(false);
    }
  }, [id, inventoryVersion, navigate, toast]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleDeleteProduct = async () => {
    setDeleting(true);
    try {
      await productService.deleteProduct(id);
      toast.success('Product deleted');
      await notifyInventoryChanged();
      navigate('/');
    } catch (err) {
      toast.error(err.message || 'Cannot delete product');
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading || !product) {
    return (
      <div className="space-y-4">
        <div className="h-32 bg-white rounded-2xl border border-gray-200 animate-pulse" />
        <div className="h-64 bg-white rounded-2xl border border-gray-200 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Navigation & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7B8580] hover:text-[#174C35]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-sm font-medium text-[#202A25]"
          >
            <Edit2 className="w-4 h-4 text-[#2E8054]" />
            Edit Product
          </button>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-sm font-medium text-red-700"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        </div>
      </div>

      {/* Product Header Card */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row gap-6">
          <div className="w-28 h-28 rounded-2xl bg-[#E8F4EC] border border-gray-200 flex items-center justify-center overflow-hidden shrink-0">
            {product.image_url ? (
              <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
            ) : (
              <Package className="w-10 h-10 text-[#174C35]" />
            )}
          </div>

          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#2E8054]">
                  <button
                    type="button"
                    onClick={() => navigate(`/?category=${product.category_id}`)}
                    className="hover:underline"
                  >
                    {product.category_name}
                  </button>
                  {' › '}
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/?category=${product.category_id}&subcategory=${product.subcategory_id}`)
                    }
                    className="hover:underline"
                  >
                    {product.subcategory_name}
                  </button>
                </div>
                <h1 className="text-2xl font-bold text-[#202A25] mt-0.5">{product.name}</h1>
                <p className="text-sm text-[#7B8580]">
                  {product.generic_name || 'No generic name'} • Brand: {product.brand || 'Unbranded'}
                </p>
              </div>

              <StockStatusBadge
                availableStock={product.available_stock}
                minStockLevel={product.minimum_stock_level}
                nearestExpiryDate={product.nearest_expiry_date}
              />
            </div>

            {product.description && (
              <p className="text-sm text-[#202A25] bg-[#F8FAF9] p-3 rounded-xl border border-gray-100">
                {product.description}
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
              <div className="p-3 rounded-xl bg-[#F8FAF9] border border-gray-100">
                <div className="text-[11px] text-[#7B8580] uppercase font-semibold">Active Stock</div>
                <div className="text-lg font-bold text-[#174C35]">
                  {product.available_stock} <span className="text-xs font-normal">{product.unit_type}</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAF9] border border-gray-100">
                <div className="text-[11px] text-[#7B8580] uppercase font-semibold">Expired Units</div>
                <div className="text-lg font-bold text-red-600">{product.expired_stock || 0}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAF9] border border-gray-100">
                <div className="text-[11px] text-[#7B8580] uppercase font-semibold">Purchase Price</div>
                <div className="text-lg font-bold text-[#202A25]">
                  {formatCurrency(product.purchase_price)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAF9] border border-gray-100">
                <div className="text-[11px] text-[#7B8580] uppercase font-semibold">Selling Price</div>
                <div className="text-lg font-bold text-[#2E8054]">
                  {formatCurrency(product.selling_price)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAF9] border border-gray-100">
                <div className="text-[11px] text-[#7B8580] uppercase font-semibold">Min Level / Barcode</div>
                <div className="text-sm font-semibold text-[#202A25] flex items-center gap-1.5 mt-0.5">
                  <span>Min: {product.minimum_stock_level}</span>
                  {product.barcode && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#7B8580]">
                      <Barcode className="w-3.5 h-3.5" />
                      {product.barcode}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Batch-Level Inventory Section */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E8F4EC] text-[#174C35] flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#202A25]">
                Batch-Level Inventory ({batches.length})
              </h2>
              <p className="text-xs text-[#7B8580]">
                Total available stock ({product.available_stock}) is computed dynamically from active non-expired batches.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingBatch(null);
              setBatchModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Batch
          </button>
        </div>

        <BatchTable
          batches={batches}
          onEditBatch={(b) => {
            setEditingBatch(b);
            setBatchModalOpen(true);
          }}
          onAdjustStock={(b) => setAdjustBatch(b)}
        />
      </div>

      {/* Stock Movement Audit History */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-3">
        <h2 className="text-base font-semibold text-[#202A25]">Batch & Stock Movement History</h2>
        {movements.length === 0 ? (
          <p className="text-sm text-[#7B8580]">No stock movements recorded yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAF9] border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-[#7B8580]">
                  <th className="py-2.5 px-4">Date & Time</th>
                  <th className="py-2.5 px-4">Movement Type</th>
                  <th className="py-2.5 px-4">Batch #</th>
                  <th className="py-2.5 px-4 text-right">Qty Change</th>
                  <th className="py-2.5 px-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 px-4 text-xs text-[#7B8580] whitespace-nowrap">
                      {formatDateTime(m.created_at)}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-[#202A25]">{m.movement_type}</td>
                    <td className="py-2.5 px-4 text-xs text-[#7B8580]">{m.batch_number}</td>
                    <td
                      className={`py-2.5 px-4 text-right font-bold tabular-nums ${
                        m.quantity_change >= 0 ? 'text-[#2E8054]' : 'text-red-600'
                      }`}
                    >
                      {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#7B8580]">{m.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <BatchFormModal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        productId={product.id}
        editingBatch={editingBatch}
        defaultPrices={{
          purchase_price: product.purchase_price,
          selling_price: product.selling_price,
        }}
      />

      <StockAdjustmentModal
        open={Boolean(adjustBatch)}
        onClose={() => setAdjustBatch(null)}
        batch={adjustBatch}
      />

      <AddItemModal
        openOverride={editOpen}
        onCloseOverride={() => setEditOpen(false)}
        editingProduct={product}
      />

      <ConfirmationDialog
        open={deleteOpen}
        title="Delete Product"
        message={`Are you sure you want to delete "${product.name}"?`}
        confirmLabel="Delete Product"
        loading={deleting}
        onConfirm={handleDeleteProduct}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
