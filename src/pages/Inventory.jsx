import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ChevronRight,
  Copy,
  Database,
  FolderTree,
  Layers,
  Package,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { analyticsService } from '../services/analyticsService';
import { productService } from '../services/productService';
import { CategoryIcon } from '../utils/icons';
import ProductFilters from '../components/products/ProductFilters';
import ProductTable from '../components/products/ProductTable';
import Pagination from '../components/common/Pagination';
import AddItemModal from '../components/products/AddItemModal';
import ConfirmationDialog from '../components/common/ConfirmationDialog';
import fullSetupSql from '../../supabase/full_setup.sql?raw';

export default function Inventory() {
  const { categories, schemaError, inventoryVersion, openAddItemModal, notifyInventoryChanged } =
    useInventory();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [copiedSql, setCopiedSql] = useState(false);

  const categoryId = searchParams.get('category') || '';
  const subcategoryId = searchParams.get('subcategory') || '';

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) || null,
    [categories, categoryId]
  );

  const selectedSubcategory = useMemo(
    () => selectedCategory?.subcategories?.find((s) => s.id === subcategoryId) || null,
    [selectedCategory, subcategoryId]
  );

  const [overview, setOverview] = useState(null);
  const [products, setProducts] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('created_at_desc');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [editingProduct, setEditingProduct] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Reset page & local search when switching category/subcategory
  useEffect(() => {
    setPage(1);
    setSearch('');
    setStockFilter('ALL');
  }, [categoryId, subcategoryId]);

  const loadData = useCallback(async () => {
    if (schemaError) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (!categoryId) {
        const [metrics, recentRes] = await Promise.all([
          analyticsService.fetchInventoryOverview(),
          productService.fetchProducts({ page: 1, pageSize: 8, sortBy: 'created_at_desc' }),
        ]);
        setOverview(metrics);
        setProducts(recentRes.data);
        setTotalCount(recentRes.count);
      } else {
        const res = await productService.fetchProducts({
          categoryId,
          subcategoryId: subcategoryId || null,
          search,
          stockFilter,
          sortBy,
          page,
          pageSize,
        });
        setProducts(res.data);
        setTotalCount(res.count);
      }
    } catch (err) {
      console.error('Failed to load inventory:', err);
      const msg = String(err?.message || '');
      if (!msg.toLowerCase().includes('schema cache')) {
        toast.error(msg || 'Failed to load inventory');
      }
    } finally {
      setLoading(false);
    }
  }, [categoryId, subcategoryId, search, stockFilter, sortBy, page, inventoryVersion, schemaError, toast]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(fullSetupSql);
      setCopiedSql(true);
      toast.success('Copied full setup SQL to clipboard');
      setTimeout(() => setCopiedSql(false), 3000);
    } catch {
      toast.error('Copy failed — open supabase/full_setup.sql in your editor');
    }
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDeleteProduct = async () => {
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

  // CASE 1: No Category Selected -> Category-First Inventory Landing View
  if (!categoryId) {
    return (
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
          <div>
            <h1 className="text-2xl font-bold text-[#202A25]">Pharmacy Inventory</h1>
            <p className="text-sm text-[#7B8580] mt-1">
              Manage your pharmacy inventory in one place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/categories')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-sm font-medium text-[#202A25]"
            >
              <FolderTree className="w-4 h-4 text-[#2E8054]" />
              Manage Categories
            </button>
            <button
              type="button"
              onClick={() => openAddItemModal()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Item
            </button>
          </div>
        </div>

        {/* Database Setup Banner (shown when Supabase tables/views haven't been initialized yet) */}
        {schemaError && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-6 space-y-3 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-bold text-amber-950">
                  {schemaError.toLowerCase().includes('permission denied')
                    ? 'Supabase Table Permissions Need Updating'
                    : 'Supabase Database Tables Not Created Yet'}
                </h2>
                <p className="text-xs text-amber-900 mt-1 leading-relaxed">
                  Your Supabase project is connected, but the database returned:{' '}
                  <code className="bg-amber-100 px-1.5 py-0.5 rounded font-semibold">
                    {schemaError}
                  </code>
                  . Click <strong>Copy Full Setup SQL</strong>, run it once in your Supabase
                  Dashboard <strong>SQL Editor</strong>, then click <strong>Retry Connection</strong>.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopySql}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#174C35] hover:bg-[#103726] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedSql ? 'Copied Setup SQL!' : 'Copy Full Setup SQL'}
                  </button>
                  <button
                    type="button"
                    onClick={() => notifyInventoryChanged()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry Connection
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#7B8580]">
                Total Products
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#E8F4EC] text-[#174C35] flex items-center justify-center">
                <Package className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold text-[#202A25] tabular-nums">
              {overview?.totalProducts ?? 0}
            </div>
            <p className="text-xs text-[#7B8580] mt-1">
              {overview?.totalStockUnits ?? 0} active units across batches
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#7B8580]">
                Total Categories
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#E8F4EC] text-[#174C35] flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold text-[#202A25] tabular-nums">
              {overview?.totalCategories ?? categories.length}
            </div>
            <p className="text-xs text-[#7B8580] mt-1">Dynamic category hierarchy</p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/stock')}
            className="text-left bg-white rounded-2xl border border-gray-200 p-5 shadow-xs hover:border-amber-300 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#7B8580]">
                Low Stock
              </span>
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold text-[#202A25] tabular-nums">
              {overview?.lowStockCount ?? 0}
            </div>
            <p className="text-xs text-amber-700 mt-1">
              {overview?.outOfStockCount ?? 0} out of stock
            </p>
          </button>

          <button
            type="button"
            onClick={() => navigate('/expiry')}
            className="text-left bg-white rounded-2xl border border-gray-200 p-5 shadow-xs hover:border-red-300 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#7B8580]">
                Expiring Soon
              </span>
              <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                <CalendarClock className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold text-[#202A25] tabular-nums">
              {overview?.expiringSoonCount ?? 0}
            </div>
            <p className="text-xs text-red-600 mt-1">
              {overview?.expiredCount ?? 0} already expired
            </p>
          </button>
        </div>

        {/* Category-First Prompt Banner + Dynamic Category Cards */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100">
            <div>
              <h2 className="text-base font-semibold text-[#202A25]">
                Select a category from the sidebar to view its inventory.
              </h2>
              <p className="text-xs text-[#7B8580] mt-0.5">
                Or pick any pharmacy department below to inspect subcategories and stored items.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/?category=${cat.id}`)}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-gray-200 bg-[#F8FAF9] hover:bg-[#E8F4EC] hover:border-[#2E8054]/40 text-left transition-all group"
              >
                <div className="w-10 h-10 rounded-xl bg-white border border-gray-200 text-[#174C35] flex items-center justify-center shrink-0 group-hover:bg-[#174C35] group-hover:text-white transition-colors">
                  <CategoryIcon name={cat.icon} className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[#202A25] truncate">{cat.name}</div>
                  <div className="text-xs text-[#7B8580]">
                    {cat.subcategories?.length || 0} subcategories • {cat.product_count ?? 0} items
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#7B8580] group-hover:text-[#174C35] shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* Recent Inventory Items */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#202A25]">Recent Inventory Items</h2>
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="text-xs font-semibold text-[#2E8054] hover:underline"
            >
              View All Products &rarr;
            </button>
          </div>
          <ProductTable
            products={products}
            loading={loading}
            onEdit={(p) => setEditingProduct(p)}
            onDelete={(p) => setDeleteTarget(p)}
            emptyTitle="No products added yet"
            emptyDescription='Click the green "+ Add Item" button to add your first medicine or pharmacy product.'
          />
        </div>

        <AddItemModal
          openOverride={Boolean(editingProduct)}
          onCloseOverride={() => setEditingProduct(null)}
          editingProduct={editingProduct}
        />

        <ConfirmationDialog
          open={Boolean(deleteTarget)}
          title="Delete Product"
          message={`Are you sure you want to delete "${deleteTarget?.name}"? All associated batch records without invoice history will be removed.`}
          confirmLabel="Delete Product"
          loading={deleting}
          onConfirm={handleDeleteProduct}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    );
  }

  // CASE 2 & 3: Main Category or Subcategory Selected
  return (
    <div className="space-y-5">
      {/* Breadcrumb & Header */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <nav className="flex items-center gap-1.5 text-xs text-[#7B8580] mb-1.5">
              <button type="button" onClick={() => navigate('/')} className="hover:text-[#174C35]">
                Inventory
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <button
                type="button"
                onClick={() => navigate(`/?category=${categoryId}`)}
                className={selectedSubcategory ? 'hover:text-[#174C35]' : 'font-semibold text-[#174C35]'}
              >
                {selectedCategory?.name || 'Category'}
              </button>
              {selectedSubcategory && (
                <>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span className="font-semibold text-[#174C35]">{selectedSubcategory.name}</span>
                </>
              )}
            </nav>

            <div className="flex items-center gap-3">
              {selectedCategory && (
                <div className="w-10 h-10 rounded-xl bg-[#E8F4EC] text-[#174C35] flex items-center justify-center shrink-0">
                  <CategoryIcon name={selectedCategory.icon} className="w-5 h-5" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl font-bold text-[#202A25]">
                    {selectedSubcategory ? selectedSubcategory.name : selectedCategory?.name}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E8F4EC] text-[#174C35] text-xs font-semibold">
                    {totalCount} {totalCount === 1 ? 'product' : 'products'}
                  </span>
                </div>
                <p className="text-xs text-[#7B8580] mt-0.5">
                  {selectedSubcategory
                    ? selectedSubcategory.description || `Products stored under ${selectedSubcategory.name}`
                    : selectedCategory?.description || 'All products across subcategories in this category'}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openAddItemModal(categoryId, subcategoryId)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold shadow-sm transition-colors self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>

        {/* Subcategory Quick Selector Pills */}
        {selectedCategory?.subcategories?.length > 0 && (
          <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(`/?category=${categoryId}`)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                !subcategoryId
                  ? 'bg-[#174C35] text-white'
                  : 'bg-[#F8FAF9] text-[#202A25] hover:bg-[#E8F4EC]'
              }`}
            >
              All ({selectedCategory.product_count ?? 0})
            </button>
            {selectedCategory.subcategories.map((sub) => {
              const active = sub.id === subcategoryId;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => navigate(`/?category=${categoryId}&subcategory=${sub.id}`)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#174C35] text-white'
                      : 'bg-[#F8FAF9] text-[#202A25] hover:bg-[#E8F4EC]'
                  }`}
                >
                  {sub.name} ({sub.product_count ?? 0})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Filters & Product Table */}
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
        emptyTitle={`No items in ${selectedSubcategory?.name || selectedCategory?.name || 'this selection'}`}
        emptyDescription='Click "+ Add Item" to add a product directly into this category.'
      />

      <Pagination page={page} pageSize={pageSize} total={totalCount} onPageChange={setPage} />

      <AddItemModal
        openOverride={Boolean(editingProduct)}
        onCloseOverride={() => setEditingProduct(null)}
        editingProduct={editingProduct}
      />

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete Product"
        loading={deleting}
        onConfirm={handleDeleteProduct}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
