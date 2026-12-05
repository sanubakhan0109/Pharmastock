# PharmaStock — Pharmacy Inventory Management System

A modern, category-first **Pharmacy Inventory Management System** built with **React**, **Vite**, **Tailwind CSS**, and **Supabase** (PostgreSQL, Auth, Storage, Row-Level Security, and atomic PL/pgSQL RPC functions).

---

## Key Features

- **Dynamic Category-First Navigation**: Fixed dark-green sidebar dynamically loaded from Supabase (`categories` & `subcategories` tables) with expandable accordions for 14+ pharmacy departments (Medicines, Syrups, Injections, Creams & Ointments, Cosmetics & Skincare, Baby Care, Personal Care, Medical Devices, First Aid, Surgical Items, Eye & Ear Care, Women's Healthcare, Nutrition & Health Drinks, Dental Care).
- **Dynamic Category Management**: Create, edit, and delete main categories and subcategories with icon selection. Deletion of categories/subcategories containing products is safely blocked. Newly created categories/subcategories appear immediately in the sidebar and Add Item dropdowns.
- **Global Search**: Live search across all categories and subcategories by product name, brand, or generic name.
- **Add Item with Dependent Dropdowns**: Selecting a Main Category dynamically loads only its associated Subcategories. Supports product image upload to Supabase Storage (`product-images`) and creates initial batch stock atomically.
- **Batch-Level Inventory Tracking**: Tracks multiple batches per product with independent manufacturing dates, expiry dates, purchase/selling prices, and quantities. Available stock is computed dynamically from active non-expired batches via the `product_inventory_summary` SQL view.
- **Stock & Expiry Management**: Tracks In Stock, Low Stock, Out of Stock, Expired, and Expiring Soon (30 / 60 / 90 days) with full `stock_movements` audit trails.
- **Suppliers & Atomic Purchases**: Manage suppliers (with GST & purchase history) and record supplier purchase invoices atomically via `record_purchase` RPC.
- **FEFO Sales & Billing**: POS billing deducts stock using **First Expiry, First Out (FEFO)** via `process_sale_fefo` RPC, blocks expired batches from sale, prevents negative stock, and generates printable invoices.
- **Analytics & CSV Reports**: Live Recharts analytics and 9 exportable CSV reports (Daily/Weekly/Monthly Sales, Purchases, Inventory, Low Stock, Expiry, Category-wise Inventory, Best Selling Products).

---

## Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4, React Router DOM, Lucide React, Recharts
- **Backend / DB**: Supabase PostgreSQL, Supabase Storage, Row-Level Security (RLS), PL/pgSQL RPCs
- **Backend / DB**: Supabase PostgreSQL, Supabase Auth, Supabase Storage, Row-Level Security (RLS), PL/pgSQL RPCs

---

## Supabase Setup Instructions

1. **Create a Supabase Project** at [supabase.com](https://supabase.com).
2. **Run SQL Migrations & Seed Data** in the Supabase Dashboard **SQL Editor** in this exact order:
   1. `supabase/migrations/20261126000001_initial_schema.sql`
   2. `supabase/migrations/20261126000002_rls_and_functions.sql`
   3. `supabase/migrations/20261126000004_restore_authenticated_access.sql` (cleans up anonymous policies if the temporary no-login migration was previously applied)
   4. `supabase/seed.sql` (only for a new project; existing inventory data does not need reseeding)
3. **Configure Environment Variables**:
   Copy `.env.example` to `.env` and fill in your project credentials from **Project Settings → API**:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-supabase-publishable-key
   ```
   The frontend uses only the Supabase publishable key. Never expose a secret or service-role key in the browser.
4. **Create or register an admin account** on the `/login` page. Supabase Auth email/password accounts are used for sign-in and registration; the database trigger creates each user's matching `public.profiles` record.

The application requires a signed-in Supabase user for inventory access. RLS policies authorize authenticated pharmacy staff, and inventory RPCs require `auth.uid()`. Migration 004 removes anonymous inventory permissions from the temporary no-login setup without deleting tables or inventory records.

---

## Local Development

```bash
npm install
npm run dev
```

Open the localhost URL printed by Vite. Logged-out visitors are redirected to `/login`; successful sign-in opens the inventory dashboard.

Build for production:

```bash
npm run build
```

> **Note on Preview Sandbox Mode**: If Supabase credentials are not configured, the app retains its local preview mode, including a sandbox session for testing the UI. Sandbox data is stored in `localStorage` and is not live Supabase data.
