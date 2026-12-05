import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import { categoryService } from '../../services/categoryService';
import { useInventory } from '../../context/InventoryContext';
import { useToast } from '../../context/ToastContext';

export default function AddSubcategoryModal({
  open,
  onClose,
  defaultCategoryId = '',
  editingSubcategory = null,
}) {
  const { categories, refreshCategories } = useInventory();
  const toast = useToast();

  const [categoryId, setCategoryId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setCategoryId(editingSubcategory?.category_id || defaultCategoryId || '');
      setName(editingSubcategory?.name || '');
      setDescription(editingSubcategory?.description || '');
      setError('');
    }
  }, [open, defaultCategoryId, editingSubcategory]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!categoryId) {
      setError('Please select a main category.');
      return;
    }
    if (!name.trim()) {
      setError('Subcategory name is required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      if (editingSubcategory) {
        await categoryService.updateSubcategory(editingSubcategory.id, {
          category_id: categoryId,
          name,
          description,
        });
        toast.success(`Updated subcategory "${name.trim()}"`);
      } else {
        await categoryService.createSubcategory({
          category_id: categoryId,
          name,
          description,
        });
        toast.success(`Created subcategory "${name.trim()}"`);
      }
      await refreshCategories();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save subcategory');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingSubcategory ? 'Edit Subcategory' : 'Add Subcategory'}
      subtitle="Subcategories appear indented under their parent category in the sidebar."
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
            Main Category <span className="text-red-500">*</span>
          </label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={Boolean(editingSubcategory)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054] disabled:bg-gray-100"
            required
          >
            <option value="">Select Main Category...</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#202A25] mb-1.5">
            Subcategory Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Immunity Boosters"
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
            placeholder="Optional description..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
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
            {submitting ? 'Saving...' : editingSubcategory ? 'Save Changes' : 'Create Subcategory'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
