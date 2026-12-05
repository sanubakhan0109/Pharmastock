import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Edit2, FolderPlus, Plus, Search, Trash2 } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { categoryService } from '../services/categoryService';
import { CategoryIcon } from '../utils/icons';
import AddCategoryModal from '../components/categories/AddCategoryModal';
import AddSubcategoryModal from '../components/categories/AddSubcategoryModal';
import ConfirmationDialog from '../components/common/ConfirmationDialog';

export default function Categories() {
  const { categories, refreshCategories } = useInventory();
  const toast = useToast();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState(() => new Set());

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);

  const [subModalOpen, setSubModalOpen] = useState(false);
  const [defaultCatForSub, setDefaultCatForSub] = useState('');
  const [editingSubcategory, setEditingSubcategory] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'category' | 'subcategory', item }
  const [deleting, setDeleting] = useState(false);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories
      .map((cat) => {
        const catMatches = cat.name.toLowerCase().includes(q) || cat.description?.toLowerCase().includes(q);
        const matchingSubs = (cat.subcategories || []).filter(
          (s) => s.name.toLowerCase().includes(q) || s.description?.toLowerCase().includes(q)
        );
        if (catMatches) return cat;
        if (matchingSubs.length > 0) return { ...cat, subcategories: matchingSubs };
        return null;
      })
      .filter(Boolean);
  }, [categories, search]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'category') {
        await categoryService.deleteCategory(deleteTarget.item.id);
        toast.success(`Deleted category "${deleteTarget.item.name}"`);
      } else {
        await categoryService.deleteSubcategory(deleteTarget.item.id);
        toast.success(`Deleted subcategory "${deleteTarget.item.name}"`);
      }
      setDeleteTarget(null);
      await refreshCategories();
    } catch (err) {
      toast.error(err.message || 'Deletion blocked');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-[#202A25]">Category Management</h1>
          <p className="text-sm text-[#7B8580] mt-1">
            Create, edit, and organize pharmacy categories & subcategories. Updates reflect immediately in the sidebar.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingSubcategory(null);
              setDefaultCatForSub('');
              setSubModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#2E8054] text-[#174C35] bg-[#E8F4EC] hover:bg-[#d5ebd9] text-sm font-semibold transition-colors"
          >
            <FolderPlus className="w-4 h-4" />
            Add Subcategory
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingCategory(null);
              setCatModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Category
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#7B8580] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search categories or subcategories..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
        />
      </div>

      {/* Categories List */}
      <div className="space-y-3">
        {filteredCategories.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-sm text-[#7B8580]">
            No categories matched &ldquo;{search}&rdquo;.
          </div>
        ) : (
          filteredCategories.map((cat) => {
            const isOpen = expandedIds.has(cat.id) || Boolean(search.trim());
            return (
              <div key={cat.id} className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
                <div className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleExpand(cat.id)}
                      className="p-1.5 rounded-lg hover:bg-gray-100 text-[#7B8580]"
                      aria-label="Toggle subcategories"
                    >
                      {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                    <div className="w-10 h-10 rounded-xl bg-[#E8F4EC] text-[#174C35] flex items-center justify-center shrink-0">
                      <CategoryIcon name={cat.icon} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/?category=${cat.id}`)}
                          className="text-base font-semibold text-[#202A25] hover:text-[#2E8054] truncate"
                        >
                          {cat.name}
                        </button>
                        <span className="px-2 py-0.5 rounded-full bg-[#E8F4EC] text-[#174C35] text-xs font-semibold">
                          {cat.product_count ?? 0} products
                        </span>
                        <span className="text-xs text-[#7B8580]">
                          ({cat.subcategories?.length || 0} subcategories)
                        </span>
                      </div>
                      {cat.description && (
                        <p className="text-xs text-[#7B8580] truncate mt-0.5">{cat.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSubcategory(null);
                        setDefaultCatForSub(cat.id);
                        setSubModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-[#174C35] bg-[#E8F4EC] hover:bg-[#d5ebd9]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Subcategory
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCategory(cat);
                        setCatModalOpen(true);
                      }}
                      className="p-2 rounded-lg text-[#7B8580] hover:text-[#2E8054] hover:bg-gray-100"
                      title="Edit Category"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: 'category', item: cat })}
                      className="p-2 rounded-lg text-[#7B8580] hover:text-red-600 hover:bg-red-50"
                      title="Delete Category"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-gray-100 bg-[#F8FAF9] px-6 py-3">
                    {!cat.subcategories || cat.subcategories.length === 0 ? (
                      <p className="text-xs text-[#7B8580] italic py-2">
                        No subcategories yet. Click &ldquo;+ Subcategory&rdquo; to add one.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                        {cat.subcategories.map((sub) => (
                          <div
                            key={sub.id}
                            className="bg-white rounded-xl border border-gray-200 px-3.5 py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => navigate(`/?category=${cat.id}&subcategory=${sub.id}`)}
                                className="text-sm font-medium text-[#202A25] hover:text-[#2E8054] truncate block"
                              >
                                {sub.name}
                              </button>
                              <span className="text-[11px] text-[#7B8580]">
                                {sub.product_count ?? 0} products
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSubcategory(sub);
                                  setDefaultCatForSub(cat.id);
                                  setSubModalOpen(true);
                                }}
                                className="p-1.5 rounded-lg text-[#7B8580] hover:text-[#2E8054] hover:bg-gray-100"
                                title="Edit Subcategory"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ type: 'subcategory', item: sub })}
                                className="p-1.5 rounded-lg text-[#7B8580] hover:text-red-600 hover:bg-red-50"
                                title="Delete Subcategory"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <AddCategoryModal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        editingCategory={editingCategory}
      />

      <AddSubcategoryModal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        defaultCategoryId={defaultCatForSub}
        editingSubcategory={editingSubcategory}
      />

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.type === 'category' ? 'Category' : 'Subcategory'}`}
        message={
          (deleteTarget?.item?.product_count || 0) > 0
            ? `"${deleteTarget?.item?.name}" currently contains ${deleteTarget?.item?.product_count} product(s). Deletion will be blocked until products are reassigned or removed.`
            : `Are you sure you want to delete "${deleteTarget?.item?.name}"?`
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
