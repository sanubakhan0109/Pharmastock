import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { computeProductInventorySummary, loadSandboxDb } from '../lib/localSandboxDb';
import { daysUntil } from '../utils/formatters';
import { fetchProductSummaryFromBaseTables, isMissingSummaryViewError } from './productService';

export const analyticsService = {
  async fetchInventoryOverview() {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const products = computeProductInventorySummary(db);
      const totalProducts = products.length;
      const totalCategories = db.categories.length;
      const totalStockUnits = products.reduce((sum, p) => sum + p.available_stock, 0);
      const lowStockProducts = products.filter(
        (p) => p.available_stock > 0 && p.available_stock <= p.minimum_stock_level
      );
      const outOfStockProducts = products.filter((p) => p.available_stock <= 0);
      const expiringSoonBatches = db.batches.filter((b) => {
        const d = daysUntil(b.expiry_date);
        return b.quantity > 0 && d !== null && d >= 0 && d <= 90;
      });
      const expiredBatches = db.batches.filter((b) => {
        const d = daysUntil(b.expiry_date);
        return b.quantity > 0 && d !== null && d < 0;
      });

      const totalSales = db.sales.length;
      const totalRevenue = db.sales.reduce((sum, s) => sum + Number(s.total_amount || 0), 0);

      // Monthly sales series
      const monthlyMap = {};
      for (const s of db.sales) {
        const key = s.sale_date.slice(0, 7);
        if (!monthlyMap[key]) monthlyMap[key] = { month: key, revenue: 0, salesCount: 0 };
        monthlyMap[key].revenue += Number(s.total_amount || 0);
        monthlyMap[key].salesCount += 1;
      }

      // Category distribution
      const catDist = db.categories.map((c) => ({
        name: c.name,
        products: products.filter((p) => p.category_id === c.id).length,
        units: products.filter((p) => p.category_id === c.id).reduce((s, p) => s + p.available_stock, 0),
      })).filter((c) => c.products > 0);

      // Top selling products
      const prodMap = Object.fromEntries(db.products.map((p) => [p.id, p.name]));
      const topMap = {};
      for (const si of db.sale_items) {
        if (!topMap[si.product_id]) {
          topMap[si.product_id] = {
            product_id: si.product_id,
            name: prodMap[si.product_id] || 'Unknown',
            quantity: 0,
            revenue: 0,
          };
        }
        topMap[si.product_id].quantity += Number(si.quantity || 0);
        topMap[si.product_id].revenue += Number(si.total_price || 0);
      }

      return {
        totalProducts,
        totalCategories,
        totalStockUnits,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        expiringSoonCount: expiringSoonBatches.length,
        expiredCount: expiredBatches.length,
        totalSales,
        totalRevenue,
        recentProducts: [...products].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 6),
        recentSales: [...db.sales].sort((a, b) => new Date(b.sale_date) - new Date(a.sale_date)).slice(0, 6),
        lowStockAlerts: lowStockProducts.slice(0, 8),
        expiringAlerts: expiringSoonBatches.slice(0, 8).map((b) => ({
          ...b,
          product_name: prodMap[b.product_id] || 'Unknown',
        })),
        monthlySales: Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month)),
        categoryDistribution: catDist,
        topSellingProducts: Object.values(topMap).sort((a, b) => b.quantity - a.quantity).slice(0, 8),
      };
    }

    const [prodRes, catRes, batchRes, salesRes, saleItemsRes] = await Promise.all([
      supabase.from('product_inventory_summary').select('*').order('created_at', { ascending: false }),
      supabase.from('categories').select('id, name'),
      supabase.from('batches').select('*, products(name)').gt('quantity', 0),
      supabase.from('sales').select('*').order('sale_date', { ascending: false }),
      supabase.from('sale_items').select('product_id, quantity, total_price, products(name)'),
    ]);

    let products;
    if (prodRes.error) {
      if (isMissingSummaryViewError(prodRes.error)) {
        products = await fetchProductSummaryFromBaseTables();
      } else {
        throw prodRes.error;
      }
    } else {
      products = prodRes.data || [];
    }
    if (catRes.error) throw catRes.error;
    if (batchRes.error) throw batchRes.error;
    if (salesRes.error) throw salesRes.error;
    if (saleItemsRes.error) throw saleItemsRes.error;

    const categories = catRes.data || [];
    const batches = batchRes.data || [];
    const sales = salesRes.data || [];
    const saleItems = saleItemsRes.data || [];

    const lowStockProducts = products.filter(
      (p) => p.available_stock > 0 && p.available_stock <= p.minimum_stock_level
    );
    const outOfStockProducts = products.filter((p) => p.available_stock <= 0);
    const expiringSoonBatches = batches.filter((b) => {
      const d = daysUntil(b.expiry_date);
      return d !== null && d >= 0 && d <= 90;
    });
    const expiredBatches = batches.filter((b) => {
      const d = daysUntil(b.expiry_date);
      return d !== null && d < 0;
    });

    const monthlyMap = {};
    for (const s of sales) {
      const key = String(s.sale_date).slice(0, 7);
      if (!monthlyMap[key]) monthlyMap[key] = { month: key, revenue: 0, salesCount: 0 };
      monthlyMap[key].revenue += Number(s.total_amount || 0);
      monthlyMap[key].salesCount += 1;
    }

    const catDist = categories
      .map((c) => ({
        name: c.name,
        products: products.filter((p) => p.category_id === c.id).length,
        units: products.filter((p) => p.category_id === c.id).reduce((s, p) => s + Number(p.available_stock || 0), 0),
      }))
      .filter((c) => c.products > 0);

    const topMap = {};
    for (const si of saleItems) {
      if (!topMap[si.product_id]) {
        topMap[si.product_id] = {
          product_id: si.product_id,
          name: si.products?.name || 'Unknown',
          quantity: 0,
          revenue: 0,
        };
      }
      topMap[si.product_id].quantity += Number(si.quantity || 0);
      topMap[si.product_id].revenue += Number(si.total_price || 0);
    }

    return {
      totalProducts: products.length,
      totalCategories: categories.length,
      totalStockUnits: products.reduce((sum, p) => sum + Number(p.available_stock || 0), 0),
      lowStockCount: lowStockProducts.length,
      outOfStockCount: outOfStockProducts.length,
      expiringSoonCount: expiringSoonBatches.length,
      expiredCount: expiredBatches.length,
      totalSales: sales.length,
      totalRevenue: sales.reduce((sum, s) => sum + Number(s.total_amount || 0), 0),
      recentProducts: products.slice(0, 6),
      recentSales: sales.slice(0, 6),
      lowStockAlerts: lowStockProducts.slice(0, 8),
      expiringAlerts: expiringSoonBatches.slice(0, 8).map((b) => ({
        ...b,
        product_name: b.products?.name || 'Unknown',
      })),
      monthlySales: Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month)),
      categoryDistribution: catDist,
      topSellingProducts: Object.values(topMap).sort((a, b) => b.quantity - a.quantity).slice(0, 8),
    };
  },
};
