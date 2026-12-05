import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { loadSandboxDb, saveSandboxDb, uuid } from '../lib/localSandboxDb';

export const categoryService = {
  async fetchCategoriesTree() {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const cats = [...db.categories].sort((a, b) => (a.sort_order || 999) - (b.sort_order || 999) || a.name.localeCompare(b.name));
      return cats.map((cat) => {
        const subs = db.subcategories
          .filter((s) => s.category_id === cat.id)
          .sort((a, b) => (a.sort_order || 999) - (b.sort_order || 999) || a.name.localeCompare(b.name))
          .map((sub) => ({
            ...sub,
            product_count: db.products.filter((p) => p.subcategory_id === sub.id).length,
          }));
        const product_count = db.products.filter((p) => p.category_id === cat.id).length;
        return {
          ...cat,
          product_count,
          subcategories: subs,
        };
      });
    }

    const [catRes, subRes, prodRes] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order', { ascending: true }).order('name', { ascending: true }),
      supabase.from('subcategories').select('*').order('sort_order', { ascending: true }).order('name', { ascending: true }),
      supabase.from('products').select('id, category_id, subcategory_id'),
    ]);

    if (catRes.error) throw catRes.error;
    if (subRes.error) throw subRes.error;
    if (prodRes.error) throw prodRes.error;

    const catCounts = {};
    const subCounts = {};
    for (const p of prodRes.data || []) {
      catCounts[p.category_id] = (catCounts[p.category_id] || 0) + 1;
      subCounts[p.subcategory_id] = (subCounts[p.subcategory_id] || 0) + 1;
    }

    return (catRes.data || []).map((cat) => ({
      ...cat,
      product_count: catCounts[cat.id] || 0,
      subcategories: (subRes.data || [])
        .filter((s) => s.category_id === cat.id)
        .map((s) => ({
          ...s,
          product_count: subCounts[s.id] || 0,
        })),
    }));
  },

  async fetchSubcategoriesByCategory(categoryId) {
    if (!categoryId) return [];
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      return db.subcategories
        .filter((s) => s.category_id === categoryId)
        .sort((a, b) => (a.sort_order || 999) - (b.sort_order || 999) || a.name.localeCompare(b.name));
    }
    const { data, error } = await supabase
      .from('subcategories')
      .select('*')
      .eq('category_id', categoryId)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });
    if (error) throw error;
    return data || [];
  },

  async createCategory({ name, description, icon }) {
    const cleanName = name.trim();
    if (!cleanName) throw new Error('Category name is required');

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      if (db.categories.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
        throw new Error(`Category "${cleanName}" already exists`);
      }
      const newCat = {
        id: uuid(),
        name: cleanName,
        description: description?.trim() || '',
        icon: icon || 'Pill',
        sort_order: db.categories.length + 1,
        created_at: new Date().toISOString(),
      };
      db.categories.push(newCat);
      saveSandboxDb(db);
      return newCat;
    }

    const { data, error } = await supabase
      .from('categories')
      .insert([{ name: cleanName, description: description?.trim() || null, icon: icon || 'Pill' }])
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateCategory(id, { name, description, icon }) {
    const cleanName = name.trim();
    if (!cleanName) throw new Error('Category name is required');

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const idx = db.categories.findIndex((c) => c.id === id);
      if (idx === -1) throw new Error('Category not found');
      if (db.categories.some((c) => c.id !== id && c.name.toLowerCase() === cleanName.toLowerCase())) {
        throw new Error(`Category "${cleanName}" already exists`);
      }
      db.categories[idx] = {
        ...db.categories[idx],
        name: cleanName,
        description: description?.trim() || '',
        icon: icon || db.categories[idx].icon,
      };
      saveSandboxDb(db);
      return db.categories[idx];
    }

    const { data, error } = await supabase
      .from('categories')
      .update({ name: cleanName, description: description?.trim() || null, icon: icon || 'Pill' })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteCategory(id) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const prodCount = db.products.filter((p) => p.category_id === id).length;
      if (prodCount > 0) {
        throw new Error(`Cannot delete category because it contains ${prodCount} product(s). Reassign or remove those products first.`);
      }
      const subCount = db.subcategories.filter((s) => s.category_id === id).length;
      if (subCount > 0) {
        // Delete empty subcategories first
        db.subcategories = db.subcategories.filter((s) => s.category_id !== id);
      }
      db.categories = db.categories.filter((c) => c.id !== id);
      saveSandboxDb(db);
      return;
    }

    const { count, error: countErr } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', id);
    if (countErr) throw countErr;
    if ((count || 0) > 0) {
      throw new Error(`Cannot delete category because it contains ${count} product(s). Reassign or remove those products first.`);
    }

    // Delete empty subcategories under this category before deleting category (ON DELETE RESTRICT)
    const { error: subDelErr } = await supabase.from('subcategories').delete().eq('category_id', id);
    if (subDelErr) throw subDelErr;

    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) throw error;
  },

  async createSubcategory({ category_id, name, description }) {
    const cleanName = name.trim();
    if (!category_id) throw new Error('Main category is required');
    if (!cleanName) throw new Error('Subcategory name is required');

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      if (
        db.subcategories.some(
          (s) => s.category_id === category_id && s.name.toLowerCase() === cleanName.toLowerCase()
        )
      ) {
        throw new Error(`Subcategory "${cleanName}" already exists in this category`);
      }
      const newSub = {
        id: uuid(),
        category_id,
        name: cleanName,
        description: description?.trim() || '',
        sort_order: db.subcategories.filter((s) => s.category_id === category_id).length + 1,
        created_at: new Date().toISOString(),
      };
      db.subcategories.push(newSub);
      saveSandboxDb(db);
      return newSub;
    }

    const { data, error } = await supabase
      .from('subcategories')
      .insert([{ category_id, name: cleanName, description: description?.trim() || null }])
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateSubcategory(id, { category_id, name, description }) {
    const cleanName = name.trim();
    if (!cleanName) throw new Error('Subcategory name is required');

    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const idx = db.subcategories.findIndex((s) => s.id === id);
      if (idx === -1) throw new Error('Subcategory not found');
      const targetCatId = category_id || db.subcategories[idx].category_id;
      if (
        db.subcategories.some(
          (s) => s.id !== id && s.category_id === targetCatId && s.name.toLowerCase() === cleanName.toLowerCase()
        )
      ) {
        throw new Error(`Subcategory "${cleanName}" already exists in this category`);
      }
      db.subcategories[idx] = {
        ...db.subcategories[idx],
        category_id: targetCatId,
        name: cleanName,
        description: description?.trim() || '',
      };
      saveSandboxDb(db);
      return db.subcategories[idx];
    }

    const { data, error } = await supabase
      .from('subcategories')
      .update({ name: cleanName, description: description?.trim() || null })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteSubcategory(id) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const prodCount = db.products.filter((p) => p.subcategory_id === id).length;
      if (prodCount > 0) {
        throw new Error(`Cannot delete subcategory because it contains ${prodCount} product(s). Reassign or remove those products first.`);
      }
      db.subcategories = db.subcategories.filter((s) => s.id !== id);
      saveSandboxDb(db);
      return;
    }

    const { count, error: countErr } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('subcategory_id', id);
    if (countErr) throw countErr;
    if ((count || 0) > 0) {
      throw new Error(`Cannot delete subcategory because it contains ${count} product(s). Reassign or remove those products first.`);
    }

    const { error } = await supabase.from('subcategories').delete().eq('id', id);
    if (error) throw error;
  },
};
