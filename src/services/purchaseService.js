import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { loadSandboxDb, saveSandboxDb, uuid } from '../lib/localSandboxDb';

export const purchaseService = {
  async fetchPurchases() {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const supMap = Object.fromEntries(db.suppliers.map((s) => [s.id, s.supplier_name]));
      const prodMap = Object.fromEntries(db.products.map((p) => [p.id, p.name]));
      const batchMap = Object.fromEntries(db.batches.map((b) => [b.id, b.batch_number]));

      return [...db.purchases]
        .sort((a, b) => new Date(b.purchase_date) - new Date(a.purchase_date))
        .map((p) => ({
          ...p,
          supplier_name: supMap[p.supplier_id] || 'Unknown',
          items: db.purchase_items
            .filter((pi) => pi.purchase_id === p.id)
            .map((pi) => ({
              ...pi,
              product_name: prodMap[pi.product_id] || 'Unknown',
              batch_number: batchMap[pi.batch_id] || '—',
            })),
        }));
    }

    const { data, error } = await supabase
      .from('purchases')
      .select('*, suppliers(supplier_name), purchase_items(*, products(name), batches(batch_number))')
      .order('purchase_date', { ascending: false });
    if (error) throw error;

    return (data || []).map((p) => ({
      ...p,
      supplier_name: p.suppliers?.supplier_name || 'Unknown',
      items: (p.purchase_items || []).map((pi) => ({
        ...pi,
        product_name: pi.products?.name || 'Unknown',
        batch_number: pi.batches?.batch_number || '—',
      })),
    }));
  },

  async recordPurchase({ supplier_id, invoice_number, purchase_date, notes, items }) {
    if (!supplier_id) throw new Error('Supplier is required');
    if (!invoice_number?.trim()) throw new Error('Invoice number is required');
    if (!items || items.length === 0) throw new Error('Add at least one purchase item');

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      if (db.purchases.some((p) => p.invoice_number.toLowerCase() === invoice_number.trim().toLowerCase())) {
        throw new Error(`Purchase invoice "${invoice_number}" already exists`);
      }

      const now = new Date().toISOString();
      const purchaseId = uuid();
      let totalAmount = 0;

      for (const item of items) {
        const qty = Number(item.quantity);
        const pPrice = Number(item.purchase_price);
        const sPrice = Number(item.selling_price);
        if (qty <= 0) throw new Error('Quantity must be greater than zero');
        if (!item.batch_number?.trim()) throw new Error('Batch number is required for all items');
        if (!item.expiry_date) throw new Error('Expiry date is required for all items');

        const lineTotal = qty * pPrice;
        totalAmount += lineTotal;

        let batch = db.batches.find(
          (b) =>
            b.product_id === item.product_id &&
            b.batch_number.toLowerCase() === item.batch_number.trim().toLowerCase()
        );

        if (batch) {
          batch.quantity += qty;
          batch.purchase_price = pPrice;
          batch.selling_price = sPrice;
          batch.supplier_id = supplier_id;
        } else {
          batch = {
            id: uuid(),
            product_id: item.product_id,
            supplier_id,
            batch_number: item.batch_number.trim(),
            manufacturing_date: item.manufacturing_date || null,
            expiry_date: item.expiry_date,
            quantity: qty,
            purchase_price: pPrice,
            selling_price: sPrice,
            created_at: now,
          };
          db.batches.push(batch);
        }

        const prod = db.products.find((p) => p.id === item.product_id);
        if (prod) {
          prod.purchase_price = pPrice;
          prod.selling_price = sPrice;
          prod.updated_at = now;
        }

        db.purchase_items.push({
          id: uuid(),
          purchase_id: purchaseId,
          product_id: item.product_id,
          batch_id: batch.id,
          quantity: qty,
          purchase_price: pPrice,
          total_price: lineTotal,
        });

        db.stock_movements.push({
          id: uuid(),
          product_id: item.product_id,
          batch_id: batch.id,
          movement_type: 'Stock Added',
          quantity_change: qty,
          reference_type: 'purchase',
          reference_id: purchaseId,
          notes: `Purchase Invoice #${invoice_number.trim()}`,
          created_at: now,
        });
      }

      db.purchases.push({
        id: purchaseId,
        supplier_id,
        invoice_number: invoice_number.trim(),
        purchase_date: purchase_date || now.split('T')[0],
        total_amount: totalAmount,
        notes: notes?.trim() || null,
        created_at: now,
      });

      saveSandboxDb(db);
      return { purchase_id: purchaseId, total_amount: totalAmount };
    }

    const { data, error } = await supabase.rpc('record_purchase', {
      p_supplier_id: supplier_id,
      p_invoice_number: invoice_number,
      p_purchase_date: purchase_date,
      p_notes: notes || null,
      p_items: items,
    });
    if (error) throw error;
    return data;
  },
};
