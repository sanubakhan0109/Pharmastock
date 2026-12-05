import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { loadSandboxDb, saveSandboxDb, uuid } from '../lib/localSandboxDb';

export const salesService = {
  async fetchSales(limit = 100) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const prodMap = Object.fromEntries(db.products.map((p) => [p.id, p.name]));
      const batchMap = Object.fromEntries(db.batches.map((b) => [b.id, b.batch_number]));
      return [...db.sales]
        .sort((a, b) => new Date(b.sale_date) - new Date(a.sale_date))
        .slice(0, limit)
        .map((s) => ({
          ...s,
          items: db.sale_items
            .filter((si) => si.sale_id === s.id)
            .map((si) => ({
              ...si,
              product_name: prodMap[si.product_id] || 'Unknown',
              batch_number: batchMap[si.batch_id] || '—',
            })),
        }));
    }

    const { data, error } = await supabase
      .from('sales')
      .select('*, sale_items(*, products(name), batches(batch_number))')
      .order('sale_date', { ascending: false })
      .limit(limit);
    if (error) throw error;

    return (data || []).map((s) => ({
      ...s,
      items: (s.sale_items || []).map((si) => ({
        ...si,
        product_name: si.products?.name || 'Unknown',
        batch_number: si.batches?.batch_number || '—',
      })),
    }));
  },

  async processSaleFefo({ customer_name, customer_phone, discount, payment_method, items }) {
    if (!items || items.length === 0) throw new Error('Cart is empty');

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const today = new Date().toISOString().split('T')[0];
      const now = new Date().toISOString();
      const saleId = uuid();
      const invoiceNumber = `INV-${today.replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      let subtotal = 0;
      for (const item of items) {
        const qty = Number(item.quantity);
        const price = Number(item.selling_price);
        if (qty <= 0) throw new Error('Item quantity must be positive');
        subtotal += qty * price;
      }

      const disc = Math.max(0, Number(discount || 0));
      if (disc > subtotal) throw new Error('Discount cannot exceed subtotal');
      const totalAmount = subtotal - disc;

      const createdItems = [];

      for (const item of items) {
        let needed = Number(item.quantity);
        const price = Number(item.selling_price);
        const prod = db.products.find((p) => p.id === item.product_id);

        const activeBatches = db.batches
          .filter((b) => b.product_id === item.product_id && b.expiry_date >= today && b.quantity > 0)
          .sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));

        const totalAvail = activeBatches.reduce((sum, b) => sum + b.quantity, 0);
        if (totalAvail < needed) {
          throw new Error(
            `Insufficient non-expired stock for "${prod?.name || item.product_id}": requested ${needed}, available ${totalAvail}`
          );
        }

        for (const batch of activeBatches) {
          if (needed <= 0) break;
          const deduct = Math.min(batch.quantity, needed);
          batch.quantity -= deduct;

          const si = {
            id: uuid(),
            sale_id: saleId,
            product_id: item.product_id,
            batch_id: batch.id,
            quantity: deduct,
            selling_price: price,
            total_price: deduct * price,
            product_name: prod?.name || 'Unknown',
            batch_number: batch.batch_number,
          };
          db.sale_items.push(si);
          createdItems.push(si);

          db.stock_movements.push({
            id: uuid(),
            product_id: item.product_id,
            batch_id: batch.id,
            movement_type: 'Stock Sold',
            quantity_change: -deduct,
            reference_type: 'sale',
            reference_id: saleId,
            notes: `Sale Invoice #${invoiceNumber} (FEFO Batch ${batch.batch_number})`,
            created_at: now,
          });

          needed -= deduct;
        }
      }

      const saleRecord = {
        id: saleId,
        invoice_number: invoiceNumber,
        customer_name: customer_name?.trim() || null,
        customer_phone: customer_phone?.trim() || null,
        subtotal,
        discount: disc,
        total_amount: totalAmount,
        payment_method: payment_method || 'Cash',
        sale_date: now,
      };
      db.sales.push(saleRecord);
      saveSandboxDb(db);

      return {
        ...saleRecord,
        items: createdItems,
      };
    }

    const { data, error } = await supabase.rpc('process_sale_fefo', {
      p_customer_name: customer_name || null,
      p_customer_phone: customer_phone || null,
      p_discount: Number(discount || 0),
      p_payment_method: payment_method || 'Cash',
      p_items: items,
    });
    if (error) throw error;

    // Fetch full sale with batch/product breakdown for invoice printing
    const { data: fullSale, error: fetchErr } = await supabase
      .from('sales')
      .select('*, sale_items(*, products(name), batches(batch_number))')
      .eq('id', data.sale_id)
      .single();
    if (fetchErr) return data;

    return {
      ...fullSale,
      items: (fullSale.sale_items || []).map((si) => ({
        ...si,
        product_name: si.products?.name || 'Unknown',
        batch_number: si.batches?.batch_number || '—',
      })),
    };
  },
};
