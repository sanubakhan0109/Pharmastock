import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { productService } from '../services/productService';
import ProductFilters from '../components/products/ProductFilters';
import ProductTable from '../components/products/ProductTable';
import Pagination from '../components/common/Pagination';
import AddItemModal from '../components/products/AddItemModal';
import ConfirmationDialog from '../components/common/ConfirmationDialog';

export default function Products() {
  const { categories, inventoryVersion, openAddItemModal, notifyInventoryChanged } = useInventory();
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('created_at_desc');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [editingProduct, setEditingProduct] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await productService.fetchProducts({
        categoryId: categoryFilter || null,
        search,
        stockFilter,
        sortBy,
        page,
        pageSize,
      });
      setProducts(res.data);
      setTotal(res.count);
    } catch (err) {
      toast.error(err.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, search, stockFilter, sortBy, page, inventoryVersion, toast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productService.deleteProduct(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
      await notifyInventoryChanged();
    } catch (err) {
      toast.error(err.message || 'Failed to delete product');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-[#202A25]">All Products</h1>
          <p className="text-sm text-[#7B8580] mt-1">
            Complete pharmacy catalog ({total} total items)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8054]/25"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => openAddItemModal(categoryFilter)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>
      </div>

      <ProductFilters
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        stockFilter={stockFilter}
        onStockFilterChange={(val) => {
          setStockFilter(val);
          setPage(1);
        }}
        sortBy={sortBy}
        onSortByChange={(val) => {
          setSortBy(val);
          setPage(1);
        }}
      />

      <ProductTable
        products={products}
        loading={loading}
        onEdit={(p) => setEditingProduct(p)}
        onDelete={(p) => setDeleteTarget(p)}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <AddItemModal
        openOverride={Boolean(editingProduct)}
        onCloseOverride={() => setEditingProduct(null)}
        editingProduct={editingProduct}
      />

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
