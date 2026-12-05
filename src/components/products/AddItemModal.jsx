import { useEffect, useState } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import Modal from '../common/Modal';
import { useInventory } from '../../context/InventoryContext';
import { useToast } from '../../context/ToastContext';
import { categoryService } from '../../services/categoryService';
import { productService } from '../../services/productService';

const UNIT_TYPES = ['Strip', 'Bottle', 'Tube', 'Vial', 'Ampoule', 'Box', 'Sachet', 'Piece', 'Pack', 'Jar'];

const emptyForm = {
  name: '',
  generic_name: '',
  brand: '',
  category_id: '',
  subcategory_id: '',
  description: '',
  quantity: '0',
  unit_type: 'Strip',
  batch_number: '',
  purchase_price: '',
  selling_price: '',
  manufacturing_date: '',
  expiry_date: '',
  minimum_stock_level: '10',
  barcode: '',
  image_url: '',
};

export default function AddItemModal({
  openOverride = undefined,
  onCloseOverride = undefined,
  editingProduct = null,
}) {
  const {
    categories,
    addItemOpen,
    addItemPreset,
    closeAddItemModal,
    notifyInventoryChanged,
  } = useInventory();
  const toast = useToast();

  const isOpen = openOverride !== undefined ? openOverride : addItemOpen;
  const handleClose = onCloseOverride || closeAddItemModal;
  const isEdit = Boolean(editingProduct);

  const [form, setForm] = useState(emptyForm);
  const [subcategories, setSubcategories] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Reset form when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setImageFile(null);

    if (editingProduct) {
      setForm({
        name: editingProduct.name || '',
        generic_name: editingProduct.generic_name || '',
        brand: editingProduct.brand || '',
        category_id: editingProduct.category_id || '',
        subcategory_id: editingProduct.subcategory_id || '',
        description: editingProduct.description || '',
        quantity: '0',
        unit_type: editingProduct.unit_type || 'Strip',
        batch_number: '',
        purchase_price: String(editingProduct.purchase_price ?? ''),
        selling_price: String(editingProduct.selling_price ?? ''),
        manufacturing_date: '',
        expiry_date: '',
        minimum_stock_level: String(editingProduct.minimum_stock_level ?? 10),
        barcode: editingProduct.barcode || '',
        image_url: editingProduct.image_url || '',
      });
      setImagePreview(editingProduct.image_url || '');
    } else {
      setForm({
        ...emptyForm,
        category_id: addItemPreset.categoryId || '',
        subcategory_id: addItemPreset.subcategoryId || '',
      });
      setImagePreview('');
    }
  }, [isOpen, editingProduct, addItemPreset]);

  // Dependent dropdown: fetch subcategories dynamically whenever category_id changes
  useEffect(() => {
    let active = true;
    if (!form.category_id) {
      setSubcategories([]);
      return;
    }
    setLoadingSubs(true);
    categoryService
      .fetchSubcategoriesByCategory(form.category_id)
      .then((subs) => {
        if (!active) return;
        setSubcategories(subs);
        // Clear subcategory_id if it does not belong to newly chosen main category
        setForm((prev) => {
          const valid = subs.some((s) => s.id === prev.subcategory_id);
          return valid ? prev : { ...prev, subcategory_id: '' };
        });
      })
      .catch((err) => {
        console.error(err);
        if (active) setSubcategories([]);
      })
      .finally(() => {
        if (active) setLoadingSubs(false);
      });

    return () => {
      active = false;
    };
  }, [form.category_id]);

  const updateField = (field, value) => {
    if (field === 'category_id') {
      // Immediately clear previous subcategory when main category changes
      setForm((prev) => ({ ...prev, category_id: value, subcategory_id: '' }));
      return;
    }
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim()) return setError('Item Name is required.');
    if (!form.category_id) return setError('Please select a Main Category.');
    if (!form.subcategory_id) return setError('Please select a Subcategory.');

    const qty = Number(form.quantity || 0);
    if (!isEdit && (qty > 0 || form.batch_number.trim()) && !form.expiry_date) {
      return setError('Expiry Date is required when adding initial batch stock.');
    }
    if (form.manufacturing_date && form.expiry_date && form.expiry_date < form.manufacturing_date) {
      return setError('Expiry Date cannot be earlier than Manufacturing Date.');
    }

    setSubmitting(true);
    try {
      if (isEdit) {
        await productService.updateProduct(editingProduct.id, form, imageFile);
        toast.success(`Updated "${form.name.trim()}"`);
      } else {
        await productService.createProductWithBatch(form, imageFile);
        toast.success(`Added "${form.name.trim()}" to inventory`);
      }
      await notifyInventoryChanged();
      handleClose();
    } catch (err) {
      setError(err.message || 'Failed to save product');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      title={isEdit ? `Edit Item: ${editingProduct.name}` : 'Add New Inventory Item'}
      subtitle={
        isEdit
          ? 'Update product catalog details and category placement.'
          : 'Select a main category to load its subcategories and record initial batch stock.'
      }
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        {/* Section 1: Core Identification & Dependent Categories */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#202A25] mb-1">
              Item Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="e.g. Paracetamol 500mg"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Generic Name</label>
            <input
              type="text"
              value={form.generic_name}
              onChange={(e) => updateField('generic_name', e.target.value)}
              placeholder="e.g. Acetaminophen"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Brand</label>
            <input
              type="text"
              value={form.brand}
              onChange={(e) => updateField('brand', e.target.value)}
              placeholder="e.g. Dolo / Cipla / GSK"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
            />
          </div>

          {/* Dependent Category Dropdown 1 */}
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">
              Main Category <span className="text-red-500">*</span>
            </label>
            <select
              value={form.category_id}
              onChange={(e) => updateField('category_id', e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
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

          {/* Dependent Category Dropdown 2 */}
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1 flex items-center gap-1.5">
              <span>
                Subcategory <span className="text-red-500">*</span>
              </span>
              {loadingSubs && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2E8054]" />}
            </label>
            <select
              value={form.subcategory_id}
              onChange={(e) => updateField('subcategory_id', e.target.value)}
              disabled={!form.category_id || loadingSubs}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054] disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
              required
            >
              <option value="">
                {!form.category_id
                  ? 'Select Main Category first...'
                  : subcategories.length === 0
                    ? 'No subcategories available'
                    : 'Select Subcategory...'}
              </option>
              {subcategories.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Section 2: Pricing, Unit & Minimum Stock */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Unit Type</label>
            <select
              value={form.unit_type}
              onChange={(e) => updateField('unit_type', e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
            >
              {UNIT_TYPES.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Purchase Price (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.purchase_price}
              onChange={(e) => updateField('purchase_price', e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Selling Price (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.selling_price}
              onChange={(e) => updateField('selling_price', e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Min Stock Level</label>
            <input
              type="number"
              min="0"
              value={form.minimum_stock_level}
              onChange={(e) => updateField('minimum_stock_level', e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
            />
          </div>
        </div>

        {/* Section 3: Initial Batch Stock (only on Create) */}
        {!isEdit && (
          <div className="p-4 rounded-2xl bg-[#F8FAF9] border border-gray-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#174C35]">
                Initial Batch & Stock Details
              </h3>
              <span className="text-[11px] text-[#7B8580]">Tracked at batch level</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#202A25] mb-1">Quantity</label>
                <input
                  type="number"
                  min="0"
                  value={form.quantity}
                  onChange={(e) => updateField('quantity', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#202A25] mb-1">Batch Number</label>
                <input
                  type="text"
                  value={form.batch_number}
                  onChange={(e) => updateField('batch_number', e.target.value)}
                  placeholder="e.g. B101"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#202A25] mb-1">Manufacturing Date</label>
                <input
                  type="date"
                  value={form.manufacturing_date}
                  onChange={(e) => updateField('manufacturing_date', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#202A25] mb-1">
                  Expiry Date {(Number(form.quantity) > 0 || form.batch_number.trim()) && <span className="text-red-500">*</span>}
                </label>
                <input
                  type="date"
                  value={form.expiry_date}
                  onChange={(e) => updateField('expiry_date', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
                />
              </div>
            </div>
          </div>
        )}

        {/* Section 4: Image, Barcode & Description */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Product Image</label>
            <label className="flex flex-col items-center justify-center h-28 rounded-xl border-2 border-dashed border-gray-200 hover:border-[#2E8054] bg-[#F8FAF9] cursor-pointer overflow-hidden transition-colors">
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center gap-1 text-[#7B8580]">
                  <ImagePlus className="w-5 h-5" />
                  <span className="text-xs">Upload photo</span>
                </div>
              )}
              <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
            </label>
          </div>

          <div className="sm:col-span-2 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#202A25] mb-1">Barcode (optional)</label>
              <input
                type="text"
                value={form.barcode}
                onChange={(e) => updateField('barcode', e.target.value)}
                placeholder="Scan or enter EAN/UPC barcode"
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202A25] mb-1">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Dosage notes, storage instructions, or packaging details..."
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 flex items-center justify-end gap-2.5 border-t border-gray-100">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-[#202A25] hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
          >
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Item'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
