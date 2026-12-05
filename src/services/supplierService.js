import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { loadSandboxDb, saveSandboxDb, uuid } from '../lib/localSandboxDb';

export const supplierService = {
  async fetchSuppliers(search = '') {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      let list = [...db.suppliers].sort((a, b) => a.supplier_name.localeCompare(b.supplier_name));
      if (search?.trim()) {
        const q = search.trim().toLowerCase();
        list = list.filter(
          (s) =>
            s.supplier_name?.toLowerCase().includes(q) ||
            s.contact_person?.toLowerCase().includes(q) ||
            s.phone?.toLowerCase().includes(q) ||
            s.gst_number?.toLowerCase().includes(q)
        );
      }
      return list;
    }

    let query = supabase.from('suppliers').select('*').order('supplier_name', { ascending: true });
    if (search?.trim()) {
      const q = search.trim();
      query = query.or(`supplier_name.ilike.%${q}%,contact_person.ilike.%${q}%,phone.ilike.%${q}%,gst_number.ilike.%${q}%`);
    }
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async createSupplier(payload) {
    if (!payload.supplier_name?.trim()) throw new Error('Supplier name is required');
    if (!payload.phone?.trim()) throw new Error('Phone number is required');

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const newSup = {
        id: uuid(),
        supplier_name: payload.supplier_name.trim(),
        contact_person: payload.contact_person?.trim() || null,
        phone: payload.phone.trim(),
        email: payload.email?.trim() || null,
        address: payload.address?.trim() || null,
        gst_number: payload.gst_number?.trim() || null,
        created_at: new Date().toISOString(),
      };
      db.suppliers.push(newSup);
      saveSandboxDb(db);
      return newSup;
    }

    const { data, error } = await supabase
      .from('suppliers')
      .insert([
        {
          supplier_name: payload.supplier_name.trim(),
          contact_person: payload.contact_person?.trim() || null,
          phone: payload.phone.trim(),
          email: payload.email?.trim() || null,
          address: payload.address?.trim() || null,
          gst_number: payload.gst_number?.trim() || null,
        },
      ])
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateSupplier(id, payload) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const idx = db.suppliers.findIndex((s) => s.id === id);
      if (idx === -1) throw new Error('Supplier not found');
      db.suppliers[idx] = {
        ...db.suppliers[idx],
        supplier_name: payload.supplier_name.trim(),
        contact_person: payload.contact_person?.trim() || null,
        phone: payload.phone.trim(),
        email: payload.email?.trim() || null,
        address: payload.address?.trim() || null,
        gst_number: payload.gst_number?.trim() || null,
      };
      saveSandboxDb(db);
      return db.suppliers[idx];
    }

    const { data, error } = await supabase
      .from('suppliers')
      .update({
        supplier_name: payload.supplier_name.trim(),
        contact_person: payload.contact_person?.trim() || null,
        phone: payload.phone.trim(),
        email: payload.email?.trim() || null,
        address: payload.address?.trim() || null,
        gst_number: payload.gst_number?.trim() || null,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteSupplier(id) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      if (db.purchases.some((p) => p.supplier_id === id)) {
        throw new Error('Cannot delete supplier with existing purchase records');
      }
      db.suppliers = db.suppliers.filter((s) => s.id !== id);
      saveSandboxDb(db);
      return;
    }

    const { error } = await supabase.from('suppliers').delete().eq('id', id);
    if (error) {
      if (error.code === '23503') {
        throw new Error('Cannot delete supplier because it has recorded purchase invoices.');
      }
      throw error;
    }
  },

  async fetchSupplierPurchases(supplierId) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      return db.purchases
        .filter((p) => p.supplier_id === supplierId)
        .sort((a, b) => new Date(b.purchase_date) - new Date(a.purchase_date));
    }

    const { data, error } = await supabase
      .from('purchases')
      .select('*')
      .eq('supplier_id', supplierId)
      .order('purchase_date', { ascending: false });
    if (error) throw error;
    return data || [];
  },
};
