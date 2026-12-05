import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { loadSandboxDb, saveSandboxDb, uuid } from '../lib/localSandboxDb';

export const batchService = {
  async fetchBatchesByProduct(productId) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const supMap = Object.fromEntries(db.suppliers.map((s) => [s.id, s.supplier_name]));
      return db.batches
        .filter((b) => b.product_id === productId)
        .sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date))
        .map((b) => ({
          ...b,
          supplier_name: b.supplier_id ? supMap[b.supplier_id] || '—' : '—',
        }));
    }
    const { data, error } = await supabase
      .from('batches')
      .select('*, suppliers(supplier_name)')
      .eq('product_id', productId)
      .order('expiry_date', { ascending: true });
    if (error) throw error;
    return (data || []).map((b) => ({
      ...b,
      supplier_name: b.suppliers?.supplier_name || '—',
    }));
  },

  async fetchAllBatchesWithProduct() {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const prodMap = Object.fromEntries(db.products.map((p) => [p.id, p]));
      const catMap = Object.fromEntries(db.categories.map((c) => [c.id, c.name]));
      const supMap = Object.fromEntries(db.suppliers.map((s) => [s.id, s.supplier_name]));
      return db.batches
        .map((b) => {
          const prod = prodMap[b.product_id];
          return {
            ...b,
            product_name: prod?.name || 'Unknown',
            brand: prod?.brand || '',
            unit_type: prod?.unit_type || 'Unit',
            category_name: prod ? catMap[prod.category_id] || '' : '',
            supplier_name: b.supplier_id ? supMap[b.supplier_id] || '—' : '—',
          };
        })
        .sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));
    }

    const { data, error } = await supabase
      .from('batches')
      .select('*, products(name, brand, unit_type, categories(name)), suppliers(supplier_name)')
      .order('expiry_date', { ascending: true });
    if (error) throw error;
    return (data || []).map((b) => ({
      ...b,
      product_name: b.products?.name || 'Unknown',
      brand: b.products?.brand || '',
      unit_type: b.products?.unit_type || 'Unit',
      category_name: b.products?.categories?.name || '',
      supplier_name: b.suppliers?.supplier_name || '—',
    }));
  },

  async addBatch(payload) {
    if (!payload.product_id) throw new Error('Product is required');
    if (!payload.batch_number?.trim()) throw new Error('Batch number is required');
    if (!payload.expiry_date) throw new Error('Expiry date is required');

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const existing = db.batches.find(
        (b) =>
          b.product_id === payload.product_id &&
          b.batch_number.toLowerCase() === payload.batch_number.trim().toLowerCase()
      );
      if (existing) {
        throw new Error(`Batch "${payload.batch_number}" already exists for this product`);
      }
      const now = new Date().toISOString();
      const batchId = uuid();
      const qty = Math.max(0, Number(payload.quantity || 0));
      const newBatch = {
        id: batchId,
        product_id: payload.product_id,
        supplier_id: payload.supplier_id || null,
        batch_number: payload.batch_number.trim(),
        manufacturing_date: payload.manufacturing_date || null,
        expiry_date: payload.expiry_date,
        quantity: qty,
        purchase_price: Number(payload.purchase_price || 0),
        selling_price: Number(payload.selling_price || 0),
        created_at: now,
      };
      db.batches.push(newBatch);
      if (qty > 0) {
        db.stock_movements.push({
          id: uuid(),
          product_id: payload.product_id,
          batch_id: batchId,
          movement_type: 'Stock Added',
          quantity_change: qty,
          reference_type: 'manual_batch',
          reference_id: batchId,
          notes: `Batch ${newBatch.batch_number} added`,
          created_at: now,
        });
      }
      saveSandboxDb(db);
      return newBatch;
    }

    const { data, error } = await supabase
      .from('batches')
      .insert([
        {
          product_id: payload.product_id,
          supplier_id: payload.supplier_id || null,
          batch_number: payload.batch_number.trim(),
          manufacturing_date: payload.manufacturing_date || null,
          expiry_date: payload.expiry_date,
          quantity: Math.max(0, Number(payload.quantity || 0)),
          purchase_price: Number(payload.purchase_price || 0),
          selling_price: Number(payload.selling_price || 0),
        },
      ])
      .select()
      .single();
    if (error) throw error;

    if (Number(payload.quantity || 0) > 0) {
      await supabase.from('stock_movements').insert([
        {
          product_id: payload.product_id,
          batch_id: data.id,
          movement_type: 'Stock Added',
          quantity_change: Number(payload.quantity),
          reference_type: 'manual_batch',
          reference_id: data.id,
          notes: `Batch ${data.batch_number} added`,
        },
      ]);
    }
    return data;
  },

  async updateBatch(id, payload) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const idx = db.batches.findIndex((b) => b.id === id);
      if (idx === -1) throw new Error('Batch not found');
      db.batches[idx] = {
        ...db.batches[idx],
        batch_number: payload.batch_number?.trim() || db.batches[idx].batch_number,
        manufacturing_date: payload.manufacturing_date || null,
        expiry_date: payload.expiry_date || db.batches[idx].expiry_date,
        purchase_price: Number(payload.purchase_price ?? db.batches[idx].purchase_price),
        selling_price: Number(payload.selling_price ?? db.batches[idx].selling_price),
        supplier_id: payload.supplier_id || null,
      };
      saveSandboxDb(db);
      return db.batches[idx];
    }

    const { data, error } = await supabase
      .from('batches')
      .update({
        batch_number: payload.batch_number?.trim(),
        manufacturing_date: payload.manufacturing_date || null,
        expiry_date: payload.expiry_date,
        purchase_price: Number(payload.purchase_price),
        selling_price: Number(payload.selling_price),
        supplier_id: payload.supplier_id || null,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async adjustBatchStock({ batch_id, movement_type, quantity_change, notes }) {
    const delta = Number(quantity_change);
    if (!delta || Number.isNaN(delta)) throw new Error('Quantity change must be non-zero');

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const idx = db.batches.findIndex((b) => b.id === batch_id);
      if (idx === -1) throw new Error('Batch not found');
      const newQty = db.batches[idx].quantity + delta;
      if (newQty < 0) {
        throw new Error(`Insufficient batch stock (available: ${db.batches[idx].quantity})`);
      }
      db.batches[idx].quantity = newQty;
      db.stock_movements.push({
        id: uuid(),
        product_id: db.batches[idx].product_id,
        batch_id,
        movement_type,
        quantity_change: delta,
        reference_type: 'manual_adjustment',
        reference_id: batch_id,
        notes: notes?.trim() || null,
        created_at: new Date().toISOString(),
      });
      saveSandboxDb(db);
      return { batch_id, new_quantity: newQty };
    }

    const { data, error } = await supabase.rpc('adjust_batch_stock', {
      p_batch_id: batch_id,
      p_movement_type: movement_type,
      p_quantity_change: delta,
      p_notes: notes?.trim() || null,
    });
    if (error) throw error;
    return data;
  },

  async fetchStockMovements({ productId = null, limit = 100 } = {}) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const prodMap = Object.fromEntries(db.products.map((p) => [p.id, p]));
      const batchMap = Object.fromEntries(db.batches.map((b) => [b.id, b]));
      let list = [...db.stock_movements];
      if (productId) list = list.filter((m) => m.product_id === productId);
      return list
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, limit)
        .map((m) => ({
          ...m,
          product_name: prodMap[m.product_id]?.name || 'Unknown',
          batch_number: m.batch_id ? batchMap[m.batch_id]?.batch_number || '—' : '—',
        }));
    }

    let query = supabase
      .from('stock_movements')
      .select('*, products(name), batches(batch_number)')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (productId) query = query.eq('product_id', productId);

    const { data, error } = await query;
    if (error) throw error;
    return (data || []).map((m) => ({
      ...m,
      product_name: m.products?.name || 'Unknown',
      batch_number: m.batches?.batch_number || '—',
    }));
  },
};
