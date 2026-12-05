import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import { CATEGORY_ICON_OPTIONS, CategoryIcon } from '../../utils/icons';
import { categoryService } from '../../services/categoryService';
import { useInventory } from '../../context/InventoryContext';
import { useToast } from '../../context/ToastContext';

export default function AddCategoryModal({ open, onClose, editingCategory = null }) {
  const { refreshCategories } = useInventory();
  const toast = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('Pill');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName(editingCategory?.name || '');
      setDescription(editingCategory?.description || '');
      setIcon(editingCategory?.icon || 'Pill');
      setError('');
    }
  }, [open, editingCategory]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Category name is required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      if (editingCategory) {
        await categoryService.updateCategory(editingCategory.id, { name, description, icon });
        toast.success(`Updated category "${name.trim()}"`);
      } else {
        await categoryService.createCategory({ name, description, icon });
        toast.success(`Created category "${name.trim()}"`);
      }
      await refreshCategories();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save category');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingCategory ? 'Edit Main Category' : 'Add Main Category'}
      subtitle="Categories appear dynamically in the sidebar and Add Item form."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#202A25] mb-1.5">
            Category Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ayurvedic & Herbal"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#202A25] mb-1.5">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description of products in this category..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#202A25] mb-2">Icon Selection</label>
          <div className="grid grid-cols-6 sm:grid-cols-9 gap-2">
            {CATEGORY_ICON_OPTIONS.map((iconName) => {
              const active = icon === iconName;
              return (
                <button
                  key={iconName}
                  type="button"
                  onClick={() => setIcon(iconName)}
                  title={iconName}
                  className={`p-2.5 rounded-xl border flex items-center justify-center transition-all ${
                    active
                      ? 'bg-[#174C35] text-white border-[#174C35] shadow-sm scale-105'
                      : 'bg-[#F8FAF9] text-[#202A25] border-gray-200 hover:bg-[#E8F4EC]'
                  }`}
                >
                  <CategoryIcon name={iconName} className="w-4 h-4" />
                </button>
              );
            })}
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
            {submitting ? 'Saving...' : editingCategory ? 'Save Changes' : 'Create Category'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
