import { useCallback, useEffect, useState } from 'react';
import { Building2, Edit2, Eye, Mail, Phone, Plus, Search, Trash2 } from 'lucide-react';
import { supplierService } from '../services/supplierService';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import Modal from '../components/common/Modal';
import ConfirmationDialog from '../components/common/ConfirmationDialog';

const emptySupplier = {
  supplier_name: '',
  contact_person: '',
  phone: '',
  email: '',
  address: '',
  gst_number: '',
};

export default function Suppliers() {
  const toast = useToast();

  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptySupplier);
  const [saving, setSaving] = useState(false);

  const [viewingSupplier, setViewingSupplier] = useState(null);
  const [purchaseHistory, setPurchaseHistory] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await supplierService.fetchSuppliers(search);
      setSuppliers(list);
    } catch (err) {
      toast.error(err.message || 'Failed to fetch suppliers');
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptySupplier);
    setFormOpen(true);
  };

  const openEdit = (sup) => {
    setEditing(sup);
    setForm({
      supplier_name: sup.supplier_name || '',
      contact_person: sup.contact_person || '',
      phone: sup.phone || '',
      email: sup.email || '',
      address: sup.address || '',
      gst_number: sup.gst_number || '',
    });
    setFormOpen(true);
  };

  const openDetails = async (sup) => {
    setViewingSupplier(sup);
    try {
      const history = await supplierService.fetchSupplierPurchases(sup.id);
      setPurchaseHistory(history);
    } catch {
      setPurchaseHistory([]);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await supplierService.updateSupplier(editing.id, form);
        toast.success(`Updated supplier "${form.supplier_name}"`);
      } else {
        await supplierService.createSupplier(form);
        toast.success(`Added supplier "${form.supplier_name}"`);
      }
      setFormOpen(false);
      await loadSuppliers();
    } catch (err) {
      toast.error(err.message || 'Failed to save supplier');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await supplierService.deleteSupplier(deleteTarget.id);
      toast.success(`Deleted supplier "${deleteTarget.supplier_name}"`);
      setDeleteTarget(null);
      await loadSuppliers();
    } catch (err) {
      toast.error(err.message || 'Cannot delete supplier');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-[#202A25]">Supplier Management</h1>
          <p className="text-sm text-[#7B8580] mt-1">
            Manage pharmaceutical distributors, wholesalers, GST details, and purchase histories.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Supplier
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#7B8580] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search suppliers by name, contact, phone, GST..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30 focus:border-[#2E8054]"
        />
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-sm text-[#7B8580]">
          Loading suppliers...
        </div>
      ) : suppliers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
          <Building2 className="w-10 h-10 text-[#2E8054] mx-auto mb-2 opacity-70" />
          <h3 className="text-base font-semibold text-[#202A25]">No suppliers added yet</h3>
          <p className="text-sm text-[#7B8580] mt-1">
            Add your pharmaceutical distributors to start recording stock purchases.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {suppliers.map((sup) => (
            <div
              key={sup.id}
              className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[#202A25]">{sup.supplier_name}</h3>
                    {sup.contact_person && (
                      <p className="text-xs text-[#7B8580]">Contact: {sup.contact_person}</p>
                    )}
                  </div>
                  {sup.gst_number && (
                    <span className="px-2 py-0.5 rounded-md bg-[#E8F4EC] text-[#174C35] text-[11px] font-semibold">
                      GST: {sup.gst_number}
                    </span>
                  )}
                </div>

                <div className="space-y-1 text-xs text-[#7B8580] pt-1">
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#2E8054]" />
                    <span>{sup.phone}</span>
                  </div>
                  {sup.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-[#2E8054]" />
                      <span className="truncate">{sup.email}</span>
                    </div>
                  )}
                  {sup.address && <p className="text-xs text-[#7B8580] line-clamp-2 pt-1">{sup.address}</p>}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => openDetails(sup)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C35] hover:underline"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Purchase History
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(sup)}
                    className="p-1.5 rounded-lg text-[#7B8580] hover:text-[#2E8054] hover:bg-gray-100"
                    title="Edit Supplier"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(sup)}
                    className="p-1.5 rounded-lg text-[#7B8580] hover:text-red-600 hover:bg-red-50"
                    title="Delete Supplier"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Supplier Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Supplier' : 'Add New Supplier'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">
              Supplier Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.supplier_name}
              onChange={(e) => setForm({ ...form, supplier_name: e.target.value })}
              placeholder="e.g. MedLife Pharma Distributors"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#202A25] mb-1">Contact Person</label>
              <input
                type="text"
                value={form.contact_person}
                onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202A25] mb-1">
                Phone Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#202A25] mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202A25] mb-1">GST Number (optional)</label>
              <input
                type="text"
                value={form.gst_number}
                onChange={(e) => setForm({ ...form, gst_number: e.target.value })}
                placeholder="e.g. 27AABCU9603R1ZM"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Address</label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E8054]/30"
            />
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Supplier'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Supplier Details + Purchase History Modal */}
      <Modal
        open={Boolean(viewingSupplier)}
        onClose={() => setViewingSupplier(null)}
        title={viewingSupplier?.supplier_name || 'Supplier Details'}
        subtitle={`Phone: ${viewingSupplier?.phone || '—'} ${viewingSupplier?.gst_number ? `• GST: ${viewingSupplier.gst_number}` : ''}`}
      >
        <div className="space-y-4">
          {viewingSupplier?.address && (
            <p className="text-xs text-[#7B8580] bg-[#F8FAF9] p-3 rounded-xl">{viewingSupplier.address}</p>
          )}
          <h4 className="text-sm font-semibold text-[#202A25]">Purchase History</h4>
          {purchaseHistory.length === 0 ? (
            <p className="text-sm text-[#7B8580]">No purchase invoices recorded from this supplier yet.</p>
          ) : (
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAF9] text-[11px] uppercase text-[#7B8580]">
                  <tr>
                    <th className="py-2.5 px-4">Invoice #</th>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4 text-right">Total Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {purchaseHistory.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-4 font-semibold">{p.invoice_number}</td>
                      <td className="py-2.5 px-4 text-xs text-[#7B8580]">{formatDate(p.purchase_date)}</td>
                      <td className="py-2.5 px-4 text-right font-semibold text-[#174C35]">
                        {formatCurrency(p.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete Supplier"
        message={`Are you sure you want to delete "${deleteTarget?.supplier_name}"?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
