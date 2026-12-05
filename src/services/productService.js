import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  computeProductInventorySummary,
  loadSandboxDb,
  saveSandboxDb,
  uuid,
} from '../lib/localSandboxDb';

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export function isMissingSummaryViewError(error) {
  const msg = String(error?.message || '').toLowerCase();
  return error?.code === 'PGRST205' || msg.includes('product_inventory_summary');
}

export async function fetchProductSummaryFromBaseTables() {
  const [prodRes, catRes, subRes, batchRes] = await Promise.all([
    supabase.from('products').select('*').order('created_at', { ascending: false }),
    supabase.from('categories').select('id, name, icon'),
    supabase.from('subcategories').select('id, name'),
    supabase.from('batches').select('id, product_id, quantity, expiry_date'),
  ]);

  if (prodRes.error) throw prodRes.error;
  if (catRes.error) throw catRes.error;
  if (subRes.error) throw subRes.error;
  if (batchRes.error) throw batchRes.error;

  const today = new Date().toISOString().split('T')[0];
  const catMap = Object.fromEntries((catRes.data || []).map((c) => [c.id, c]));
  const subMap = Object.fromEntries((subRes.data || []).map((s) => [s.id, s]));
  const batchesByProd = {};
  for (const b of batchRes.data || []) {
    if (!batchesByProd[b.product_id]) batchesByProd[b.product_id] = [];
    batchesByProd[b.product_id].push(b);
  }

  return (prodRes.data || []).map((p) => {
    const pBatches = batchesByProd[p.id] || [];
    const activeBatches = pBatches.filter((b) => b.expiry_date >= today);
    const expiredBatches = pBatches.filter((b) => b.expiry_date < today);
    const positiveDates = activeBatches
      .filter((b) => Number(b.quantity) > 0 && b.expiry_date)
      .map((b) => b.expiry_date)
      .sort();

    return {
      ...p,
      category_name: catMap[p.category_id]?.name || 'Uncategorized',
      category_icon: catMap[p.category_id]?.icon || 'Pill',
      subcategory_name: subMap[p.subcategory_id]?.name || 'General',
      available_stock: activeBatches.reduce((sum, b) => sum + Number(b.quantity || 0), 0),
      total_stock: pBatches.reduce((sum, b) => sum + Number(b.quantity || 0), 0),
      expired_stock: expiredBatches.reduce((sum, b) => sum + Number(b.quantity || 0), 0),
      nearest_expiry_date: positiveDates[0] || null,
      batch_count: pBatches.length,
    };
  });
}

function applyProductFilters(items, { categoryId, subcategoryId, search, stockFilter, sortBy, page, pageSize }) {
  let filtered = [...items];
  if (categoryId) filtered = filtered.filter((p) => p.category_id === categoryId);
  if (subcategoryId) filtered = filtered.filter((p) => p.subcategory_id === subcategoryId);
  if (search?.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.brand?.toLowerCase().includes(q) ||
        p.generic_name?.toLowerCase().includes(q) ||
        p.barcode?.toLowerCase().includes(q)
    );
  }
  if (stockFilter === 'IN_STOCK') {
    filtered = filtered.filter((p) => p.available_stock > p.minimum_stock_level);
  } else if (stockFilter === 'LOW_STOCK') {
    filtered = filtered.filter((p) => p.available_stock > 0 && p.available_stock <= p.minimum_stock_level);
  } else if (stockFilter === 'OUT_OF_STOCK') {
    filtered = filtered.filter((p) => p.available_stock <= 0);
  }

  filtered.sort((a, b) => {
    switch (sortBy) {
      case 'name_asc':
        return a.name.localeCompare(b.name);
      case 'name_desc':
        return b.name.localeCompare(a.name);
      case 'stock_asc':
        return a.available_stock - b.available_stock;
      case 'stock_desc':
        return b.available_stock - a.available_stock;
      case 'price_asc':
        return Number(a.selling_price) - Number(b.selling_price);
      case 'price_desc':
        return Number(b.selling_price) - Number(a.selling_price);
      default:
        return new Date(b.created_at) - new Date(a.created_at);
    }
  });

  const start = (page - 1) * pageSize;
  return { data: filtered.slice(start, start + pageSize), count: filtered.length };
}

export const productService = {
  async uploadProductImage(file) {
    if (!file) return null;
    if (!isSupabaseConfigured) {
      return readFileAsDataUrl(file);
    }
    const ext = file.name.split('.').pop() || 'png';
    const filePath = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(filePath, file, { upsert: true });
    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
    return data.publicUrl;
  },

  async fetchProducts({
    categoryId = null,
    subcategoryId = null,
    search = '',
    stockFilter = 'ALL',
    sortBy = 'created_at_desc',
    page = 1,
    pageSize = 20,
  } = {}) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      return applyProductFilters(computeProductInventorySummary(db), {
        categoryId,
        subcategoryId,
        search,
        stockFilter,
        sortBy,
        page,
        pageSize,
      });
    }

    let query = supabase
      .from('product_inventory_summary')
      .select('*', { count: 'exact' });

    if (categoryId) query = query.eq('category_id', categoryId);
    if (subcategoryId) query = query.eq('subcategory_id', subcategoryId);

    if (search?.trim()) {
      const q = search.trim();
      query = query.or(`name.ilike.%${q}%,brand.ilike.%${q}%,generic_name.ilike.%${q}%,barcode.ilike.%${q}%`);
    }

    if (stockFilter === 'OUT_OF_STOCK') {
      query = query.lte('available_stock', 0);
    }

    switch (sortBy) {
      case 'name_asc':
        query = query.order('name', { ascending: true });
        break;
      case 'name_desc':
        query = query.order('name', { ascending: false });
        break;
      case 'stock_asc':
        query = query.order('available_stock', { ascending: true });
        break;
      case 'stock_desc':
        query = query.order('available_stock', { ascending: false });
        break;
      case 'price_asc':
        query = query.order('selling_price', { ascending: true });
        break;
      case 'price_desc':
        query = query.order('selling_price', { ascending: false });
        break;
      default:
        query = query.order('created_at', { ascending: false });
        break;
    }

    // For LOW_STOCK / IN_STOCK (comparing available_stock vs minimum_stock_level column)
    if (stockFilter === 'LOW_STOCK' || stockFilter === 'IN_STOCK') {
      const { data, error } = await query;
      if (error) {
        if (isMissingSummaryViewError(error)) {
          const all = await fetchProductSummaryFromBaseTables();
          return applyProductFilters(all, { categoryId, subcategoryId, search, stockFilter, sortBy, page, pageSize });
        }
        throw error;
      }
      const filtered = (data || []).filter((p) =>
        stockFilter === 'LOW_STOCK'
          ? p.available_stock > 0 && p.available_stock <= p.minimum_stock_level
          : p.available_stock > p.minimum_stock_level
      );
      const start = (page - 1) * pageSize;
      return {
        data: filtered.slice(start, start + pageSize),
        count: filtered.length,
      };
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await query.range(from, to);
    if (error) {
      if (isMissingSummaryViewError(error)) {
        const all = await fetchProductSummaryFromBaseTables();
        return applyProductFilters(all, { categoryId, subcategoryId, search, stockFilter, sortBy, page, pageSize });
      }
      throw error;
    }
    return { data: data || [], count: count || 0 };
  },

  async searchProductsGlobal(queryText, limit = 12) {
    const q = queryText?.trim();
    if (!q) return [];

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const lower = q.toLowerCase();
      return computeProductInventorySummary(db)
        .filter(
          (p) =>
            p.name?.toLowerCase().includes(lower) ||
            p.brand?.toLowerCase().includes(lower) ||
            p.generic_name?.toLowerCase().includes(lower)
        )
        .slice(0, limit);
    }

    const { data, error } = await supabase
      .from('product_inventory_summary')
      .select('*')
      .or(`name.ilike.%${q}%,brand.ilike.%${q}%,generic_name.ilike.%${q}%`)
      .order('name', { ascending: true })
      .limit(limit);
    if (error) {
      if (isMissingSummaryViewError(error)) {
        const all = await fetchProductSummaryFromBaseTables();
        const lower = q.toLowerCase();
        return all
          .filter(
            (p) =>
              p.name?.toLowerCase().includes(lower) ||
              p.brand?.toLowerCase().includes(lower) ||
              p.generic_name?.toLowerCase().includes(lower)
          )
          .slice(0, limit);
      }
      throw error;
    }
    return data || [];
  },

  async fetchProductById(id) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const item = computeProductInventorySummary(db).find((p) => p.id === id);
      if (!item) throw new Error('Product not found');
      return item;
    }
    const { data, error } = await supabase
      .from('product_inventory_summary')
      .select('*')
      .eq('id', id)
      .single();
    if (error) {
      if (isMissingSummaryViewError(error)) {
        const all = await fetchProductSummaryFromBaseTables();
        const found = all.find((p) => p.id === id);
        if (!found) throw new Error('Product not found');
        return found;
      }
      throw error;
    }
    return data;
  },

  async createProductWithBatch(payload, imageFile = null) {
    let imageUrl = payload.image_url || '';
    if (imageFile) {
      imageUrl = await this.uploadProductImage(imageFile);
    }

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const sub = db.subcategories.find(
        (s) => s.id === payload.subcategory_id && s.category_id === payload.category_id
      );
      if (!sub) {
        throw new Error('Selected subcategory does not belong to the selected main category');
      }
      const now = new Date().toISOString();
      const productId = uuid();
      const newProduct = {
        id: productId,
        name: payload.name.trim(),
        generic_name: payload.generic_name?.trim() || null,
        brand: payload.brand?.trim() || null,
        category_id: payload.category_id,
        subcategory_id: payload.subcategory_id,
        description: payload.description?.trim() || null,
        image_url: imageUrl || null,
        unit_type: payload.unit_type || 'Strip',
        purchase_price: Number(payload.purchase_price || 0),
        selling_price: Number(payload.selling_price || 0),
        minimum_stock_level: Number(payload.minimum_stock_level ?? 10),
        barcode: payload.barcode?.trim() || null,
        created_at: now,
        updated_at: now,
      };
      db.products.push(newProduct);

      const qty = Number(payload.quantity || 0);
      if (qty > 0 || payload.batch_number?.trim()) {
        if (!payload.expiry_date) {
          throw new Error('Expiry date is required when adding stock');
        }
        const batchId = uuid();
        db.batches.push({
          id: batchId,
          product_id: productId,
          supplier_id: payload.supplier_id || null,
          batch_number: payload.batch_number?.trim() || `B-${Date.now().toString().slice(-6)}`,
          manufacturing_date: payload.manufacturing_date || null,
          expiry_date: payload.expiry_date,
          quantity: Math.max(0, qty),
          purchase_price: Number(payload.purchase_price || 0),
          selling_price: Number(payload.selling_price || 0),
          created_at: now,
        });

        if (qty > 0) {
          db.stock_movements.push({
            id: uuid(),
            product_id: productId,
            batch_id: batchId,
            movement_type: 'Stock Added',
            quantity_change: qty,
            reference_type: 'initial_stock',
            reference_id: batchId,
            notes: 'Initial stock added with product creation',
            created_at: now,
          });
        }
      }

      saveSandboxDb(db);
      return { product_id: productId };
    }

    const { data, error } = await supabase.rpc('create_product_with_batch', {
      p_name: payload.name,
      p_generic_name: payload.generic_name || null,
      p_brand: payload.brand || null,
      p_category_id: payload.category_id,
      p_subcategory_id: payload.subcategory_id,
      p_description: payload.description || null,
      p_image_url: imageUrl || null,
      p_unit_type: payload.unit_type || 'Strip',
      p_purchase_price: Number(payload.purchase_price || 0),
      p_selling_price: Number(payload.selling_price || 0),
      p_minimum_stock_level: Number(payload.minimum_stock_level ?? 10),
      p_barcode: payload.barcode || null,
      p_quantity: Number(payload.quantity || 0),
      p_batch_number: payload.batch_number || null,
      p_manufacturing_date: payload.manufacturing_date || null,
      p_expiry_date: payload.expiry_date || null,
      p_supplier_id: payload.supplier_id || null,
    });
    if (error) throw error;
    return data;
  },

  async updateProduct(id, payload, imageFile = null) {
    let imageUrl = payload.image_url;
    if (imageFile) {
      imageUrl = await this.uploadProductImage(imageFile);
    }

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const idx = db.products.findIndex((p) => p.id === id);
      if (idx === -1) throw new Error('Product not found');
      const sub = db.subcategories.find(
        (s) => s.id === payload.subcategory_id && s.category_id === payload.category_id
      );
      if (!sub) {
        throw new Error('Selected subcategory does not belong to the selected main category');
      }
      db.products[idx] = {
        ...db.products[idx],
        name: payload.name.trim(),
        generic_name: payload.generic_name?.trim() || null,
        brand: payload.brand?.trim() || null,
        category_id: payload.category_id,
        subcategory_id: payload.subcategory_id,
        description: payload.description?.trim() || null,
        image_url: imageUrl ?? db.products[idx].image_url,
        unit_type: payload.unit_type || 'Strip',
        purchase_price: Number(payload.purchase_price || 0),
        selling_price: Number(payload.selling_price || 0),
        minimum_stock_level: Number(payload.minimum_stock_level ?? 10),
        barcode: payload.barcode?.trim() || null,
        updated_at: new Date().toISOString(),
      };
      saveSandboxDb(db);
      return db.products[idx];
    }

    const { data, error } = await supabase
      .from('products')
      .update({
        name: payload.name.trim(),
        generic_name: payload.generic_name?.trim() || null,
        brand: payload.brand?.trim() || null,
        category_id: payload.category_id,
        subcategory_id: payload.subcategory_id,
        description: payload.description?.trim() || null,
        image_url: imageUrl || null,
        unit_type: payload.unit_type || 'Strip',
        purchase_price: Number(payload.purchase_price || 0),
        selling_price: Number(payload.selling_price || 0),
        minimum_stock_level: Number(payload.minimum_stock_level ?? 10),
        barcode: payload.barcode?.trim() || null,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteProduct(id) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const usedInSales = db.sale_items.some((si) => si.product_id === id);
      const usedInPurchases = db.purchase_items.some((pi) => pi.product_id === id);
      if (usedInSales || usedInPurchases) {
        throw new Error('Cannot delete product that has recorded purchase or sale history.');
      }
      db.batches = db.batches.filter((b) => b.product_id !== id);
      db.stock_movements = db.stock_movements.filter((m) => m.product_id !== id);
      db.products = db.products.filter((p) => p.id !== id);
      saveSandboxDb(db);
      return;
    }

    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) {
      if (error.code === '23503') {
        throw new Error('Cannot delete product because it is referenced in purchase or sale records.');
      }
      throw error;
    }
  },
};
