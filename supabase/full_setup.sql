-- PharmaStock: Pharmacy Inventory Management System
-- Migration 001: Core Relational Schema, Constraints & Indexes

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles (extends Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT 'Pharmacy Admin',
  email TEXT,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'pharmacist', 'staff')),
  pharmacy_name TEXT NOT NULL DEFAULT 'PharmaStock Pharmacy',
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Main Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT NOT NULL DEFAULT 'Pill',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Subcategories
CREATE TABLE IF NOT EXISTS public.subcategories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category_id, name),
  -- Composite unique key used by products to guarantee subcategory belongs to category
  UNIQUE (id, category_id)
);

-- 4. Products
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  generic_name TEXT,
  brand TEXT,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  subcategory_id UUID NOT NULL,
  description TEXT,
  image_url TEXT,
  unit_type TEXT NOT NULL DEFAULT 'Strip',
  purchase_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
  selling_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  minimum_stock_level INTEGER NOT NULL DEFAULT 10 CHECK (minimum_stock_level >= 0),
  barcode TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_products_subcategory_in_category
    FOREIGN KEY (subcategory_id, category_id)
    REFERENCES public.subcategories(id, category_id)
    ON DELETE RESTRICT
);

-- 5. Suppliers
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT NOT NULL,
  email TEXT,
  address TEXT,
  gst_number TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Batches (Single source of truth for stock quantities & expiry)
CREATE TABLE IF NOT EXISTS public.batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  batch_number TEXT NOT NULL,
  manufacturing_date DATE,
  expiry_date DATE NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  purchase_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
  selling_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, batch_number),
  CONSTRAINT chk_batch_dates CHECK (
    manufacturing_date IS NULL OR expiry_date >= manufacturing_date
  )
);

-- 7. Purchases
CREATE TABLE IF NOT EXISTS public.purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL UNIQUE,
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Purchase Items
CREATE TABLE IF NOT EXISTS public.purchase_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id UUID NOT NULL REFERENCES public.purchases(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  purchase_price NUMERIC(12, 2) NOT NULL CHECK (purchase_price >= 0),
  total_price NUMERIC(12, 2) NOT NULL CHECK (total_price >= 0)
);

-- 9. Sales
CREATE TABLE IF NOT EXISTS public.sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  customer_name TEXT,
  customer_phone TEXT,
  subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
  discount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  payment_method TEXT NOT NULL DEFAULT 'Cash' CHECK (payment_method IN ('Cash', 'Card', 'UPI', 'Credit')),
  sale_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- 10. Sale Items
CREATE TABLE IF NOT EXISTS public.sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  selling_price NUMERIC(12, 2) NOT NULL CHECK (selling_price >= 0),
  total_price NUMERIC(12, 2) NOT NULL CHECK (total_price >= 0)
);

-- 11. Stock Movements (Audit Trail)
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  batch_id UUID REFERENCES public.batches(id) ON DELETE SET NULL,
  movement_type TEXT NOT NULL CHECK (
    movement_type IN ('Stock Added', 'Stock Sold', 'Stock Adjusted', 'Stock Returned', 'Stock Removed')
  ),
  quantity_change INTEGER NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_subcategories_category_id ON public.subcategories(category_id);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_subcategory_id ON public.products(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_products_name ON public.products(name);
CREATE INDEX IF NOT EXISTS idx_products_brand ON public.products(brand);
CREATE INDEX IF NOT EXISTS idx_products_generic_name ON public.products(generic_name);
CREATE INDEX IF NOT EXISTS idx_batches_product_id ON public.batches(product_id);
CREATE INDEX IF NOT EXISTS idx_batches_expiry_date ON public.batches(expiry_date);
CREATE INDEX IF NOT EXISTS idx_batches_supplier_id ON public.batches(supplier_id);
CREATE INDEX IF NOT EXISTS idx_purchases_supplier_id ON public.purchases(supplier_id);
CREATE INDEX IF NOT EXISTS idx_purchases_date ON public.purchases(purchase_date DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase_id ON public.purchase_items(purchase_id);
CREATE INDEX IF NOT EXISTS idx_sales_date ON public.sales(sale_date DESC);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id ON public.sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product_id ON public.stock_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_created_at ON public.stock_movements(created_at DESC);

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile on Supabase Auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1), 'Pharmacy Admin'),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'admin')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Computed product inventory view (derives available stock strictly from active batches)
CREATE OR REPLACE VIEW public.product_inventory_summary
WITH (security_invoker = true) AS
SELECT
  p.*,
  c.name AS category_name,
  c.icon AS category_icon,
  sc.name AS subcategory_name,
  COALESCE(SUM(CASE WHEN b.expiry_date >= CURRENT_DATE THEN b.quantity ELSE 0 END), 0)::INTEGER AS available_stock,
  COALESCE(SUM(b.quantity), 0)::INTEGER AS total_stock,
  COALESCE(SUM(CASE WHEN b.expiry_date < CURRENT_DATE THEN b.quantity ELSE 0 END), 0)::INTEGER AS expired_stock,
  MIN(CASE WHEN b.expiry_date >= CURRENT_DATE AND b.quantity > 0 THEN b.expiry_date END) AS nearest_expiry_date,
  COUNT(b.id)::INTEGER AS batch_count
FROM public.products p
JOIN public.categories c ON c.id = p.category_id
JOIN public.subcategories sc ON sc.id = p.subcategory_id
LEFT JOIN public.batches b ON b.product_id = p.id
GROUP BY p.id, c.name, c.icon, sc.name;


-- PharmaStock: Pharmacy Inventory Management System
-- Migration 002: Row Level Security (RLS), Storage, and Atomic Database Functions

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

-- Helper to verify authenticated pharmacy staff
CREATE OR REPLACE FUNCTION public.is_pharmacy_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL;
$$;

-- Helper to verify admin role
CREATE OR REPLACE FUNCTION public.is_pharmacy_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Profiles policies
DROP POLICY IF EXISTS "Users can view profiles when authenticated" ON public.profiles;
CREATE POLICY "Users can view profiles when authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_pharmacy_admin());

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Inventory & operational table policies (authenticated pharmacy staff only)
DROP POLICY IF EXISTS "Authenticated staff full access to categories" ON public.categories;
CREATE POLICY "Authenticated staff full access to categories"
  ON public.categories FOR ALL
  TO authenticated
  USING (public.is_pharmacy_staff())
  WITH CHECK (public.is_pharmacy_staff());

DROP POLICY IF EXISTS "Authenticated staff full access to subcategories" ON public.subcategories;
CREATE POLICY "Authenticated staff full access to subcategories"
  ON public.subcategories FOR ALL
  TO authenticated
  USING (public.is_pharmacy_staff())
  WITH CHECK (public.is_pharmacy_staff());

DROP POLICY IF EXISTS "Authenticated staff full access to products" ON public.products;
CREATE POLICY "Authenticated staff full access to products"
  ON public.products FOR ALL
  TO authenticated
  USING (public.is_pharmacy_staff())
  WITH CHECK (public.is_pharmacy_staff());

DROP POLICY IF EXISTS "Authenticated staff full access to suppliers" ON public.suppliers;
CREATE POLICY "Authenticated staff full access to suppliers"
  ON public.suppliers FOR ALL
  TO authenticated
  USING (public.is_pharmacy_staff())
  WITH CHECK (public.is_pharmacy_staff());

DROP POLICY IF EXISTS "Authenticated staff full access to batches" ON public.batches;
CREATE POLICY "Authenticated staff full access to batches"
  ON public.batches FOR ALL
  TO authenticated
  USING (public.is_pharmacy_staff())
  WITH CHECK (public.is_pharmacy_staff());

DROP POLICY IF EXISTS "Authenticated staff full access to purchases" ON public.purchases;
CREATE POLICY "Authenticated staff full access to purchases"
  ON public.purchases FOR ALL
  TO authenticated
  USING (public.is_pharmacy_staff())
  WITH CHECK (public.is_pharmacy_staff());

DROP POLICY IF EXISTS "Authenticated staff full access to purchase_items" ON public.purchase_items;
CREATE POLICY "Authenticated staff full access to purchase_items"
  ON public.purchase_items FOR ALL
  TO authenticated
  USING (public.is_pharmacy_staff())
  WITH CHECK (public.is_pharmacy_staff());

DROP POLICY IF EXISTS "Authenticated staff full access to sales" ON public.sales;
CREATE POLICY "Authenticated staff full access to sales"
  ON public.sales FOR ALL
  TO authenticated
  USING (public.is_pharmacy_staff())
  WITH CHECK (public.is_pharmacy_staff());

DROP POLICY IF EXISTS "Authenticated staff full access to sale_items" ON public.sale_items;
CREATE POLICY "Authenticated staff full access to sale_items"
  ON public.sale_items FOR ALL
  TO authenticated
  USING (public.is_pharmacy_staff())
  WITH CHECK (public.is_pharmacy_staff());

DROP POLICY IF EXISTS "Authenticated staff full access to stock_movements" ON public.stock_movements;
CREATE POLICY "Authenticated staff full access to stock_movements"
  ON public.stock_movements FOR ALL
  TO authenticated
  USING (public.is_pharmacy_staff())
  WITH CHECK (public.is_pharmacy_staff());

-- Storage bucket for product images
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Authenticated users can upload product images" ON storage.objects;
CREATE POLICY "Authenticated users can upload product images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Authenticated users can update product images" ON storage.objects;
CREATE POLICY "Authenticated users can update product images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Authenticated users can delete product images" ON storage.objects;
CREATE POLICY "Authenticated users can delete product images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Public read access for product images" ON storage.objects;
CREATE POLICY "Public read access for product images"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'product-images');

-- ============================================================================
-- SECURE ATOMIC DATABASE FUNCTIONS (RPCs)
-- ============================================================================

-- 1. Create product + initial batch + initial stock movement atomically
CREATE OR REPLACE FUNCTION public.create_product_with_batch(
  p_name TEXT,
  p_generic_name TEXT,
  p_brand TEXT,
  p_category_id UUID,
  p_subcategory_id UUID,
  p_description TEXT,
  p_image_url TEXT,
  p_unit_type TEXT,
  p_purchase_price NUMERIC,
  p_selling_price NUMERIC,
  p_minimum_stock_level INTEGER,
  p_barcode TEXT DEFAULT NULL,
  p_quantity INTEGER DEFAULT 0,
  p_batch_number TEXT DEFAULT NULL,
  p_manufacturing_date DATE DEFAULT NULL,
  p_expiry_date DATE DEFAULT NULL,
  p_supplier_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_product_id UUID;
  v_batch_id UUID;
  v_batch_num TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.products (
    name, generic_name, brand, category_id, subcategory_id,
    description, image_url, unit_type, purchase_price,
    selling_price, minimum_stock_level, barcode
  ) VALUES (
    TRIM(p_name),
    NULLIF(TRIM(COALESCE(p_generic_name, '')), ''),
    NULLIF(TRIM(COALESCE(p_brand, '')), ''),
    p_category_id,
    p_subcategory_id,
    NULLIF(TRIM(COALESCE(p_description, '')), ''),
    NULLIF(TRIM(COALESCE(p_image_url, '')), ''),
    COALESCE(NULLIF(TRIM(p_unit_type), ''), 'Strip'),
    COALESCE(p_purchase_price, 0),
    COALESCE(p_selling_price, 0),
    COALESCE(p_minimum_stock_level, 10),
    NULLIF(TRIM(COALESCE(p_barcode, '')), '')
  )
  RETURNING id INTO v_product_id;

  IF COALESCE(p_quantity, 0) > 0 OR NULLIF(TRIM(COALESCE(p_batch_number, '')), '') IS NOT NULL THEN
    IF p_expiry_date IS NULL THEN
      RAISE EXCEPTION 'Expiry date is required when creating an initial batch';
    END IF;

    v_batch_num := COALESCE(NULLIF(TRIM(p_batch_number), ''), 'BATCH-' || TO_CHAR(NOW(), 'YYMMDD-HH24MISS'));

    INSERT INTO public.batches (
      product_id, supplier_id, batch_number, manufacturing_date,
      expiry_date, quantity, purchase_price, selling_price
    ) VALUES (
      v_product_id,
      p_supplier_id,
      v_batch_num,
      p_manufacturing_date,
      p_expiry_date,
      GREATEST(COALESCE(p_quantity, 0), 0),
      COALESCE(p_purchase_price, 0),
      COALESCE(p_selling_price, 0)
    )
    RETURNING id INTO v_batch_id;

    IF COALESCE(p_quantity, 0) > 0 THEN
      INSERT INTO public.stock_movements (
        product_id, batch_id, movement_type, quantity_change,
        reference_type, reference_id, notes, created_by
      ) VALUES (
        v_product_id, v_batch_id, 'Stock Added', p_quantity,
        'initial_stock', v_batch_id, 'Initial stock added with product creation', auth.uid()
      );
    END IF;
  END IF;

  RETURN jsonb_build_object('product_id', v_product_id, 'batch_id', v_batch_id);
END;
$$;

-- 2. Adjust batch stock atomically with audit trail
CREATE OR REPLACE FUNCTION public.adjust_batch_stock(
  p_batch_id UUID,
  p_movement_type TEXT,
  p_quantity_change INTEGER,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_batch RECORD;
  v_new_qty INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Batch not found';
  END IF;

  v_new_qty := v_batch.quantity + p_quantity_change;
  IF v_new_qty < 0 THEN
    RAISE EXCEPTION 'Insufficient batch quantity (available: %, requested change: %)', v_batch.quantity, p_quantity_change;
  END IF;

  UPDATE public.batches SET quantity = v_new_qty WHERE id = p_batch_id;

  INSERT INTO public.stock_movements (
    product_id, batch_id, movement_type, quantity_change,
    reference_type, reference_id, notes, created_by
  ) VALUES (
    v_batch.product_id, p_batch_id, p_movement_type, p_quantity_change,
    'manual_adjustment', p_batch_id, p_notes, auth.uid()
  );

  RETURN jsonb_build_object('batch_id', p_batch_id, 'new_quantity', v_new_qty);
END;
$$;

-- 3. Record purchase atomically (creates purchase, batches, purchase_items, stock_movements)
CREATE OR REPLACE FUNCTION public.record_purchase(
  p_supplier_id UUID,
  p_invoice_number TEXT,
  p_purchase_date DATE,
  p_notes TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_purchase_id UUID;
  v_total_amount NUMERIC(12, 2) := 0;
  v_item JSONB;
  v_batch_id UUID;
  v_qty INTEGER;
  v_p_price NUMERIC(12, 2);
  v_s_price NUMERIC(12, 2);
  v_line_total NUMERIC(12, 2);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'At least one purchase item is required';
  END IF;

  INSERT INTO public.purchases (
    supplier_id, invoice_number, purchase_date, total_amount, notes, created_by
  ) VALUES (
    p_supplier_id, TRIM(p_invoice_number), COALESCE(p_purchase_date, CURRENT_DATE), 0, p_notes, auth.uid()
  )
  RETURNING id INTO v_purchase_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    v_p_price := (v_item->>'purchase_price')::NUMERIC(12, 2);
    v_s_price := (v_item->>'selling_price')::NUMERIC(12, 2);

    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Purchase quantity must be greater than zero';
    END IF;

    v_line_total := v_qty * v_p_price;
    v_total_amount := v_total_amount + v_line_total;

    -- Upsert batch: if same product_id + batch_number exists, increment quantity
    INSERT INTO public.batches (
      product_id, supplier_id, batch_number, manufacturing_date,
      expiry_date, quantity, purchase_price, selling_price
    ) VALUES (
      (v_item->>'product_id')::UUID,
      p_supplier_id,
      TRIM(v_item->>'batch_number'),
      NULLIF(v_item->>'manufacturing_date', '')::DATE,
      (v_item->>'expiry_date')::DATE,
      v_qty,
      v_p_price,
      v_s_price
    )
    ON CONFLICT (product_id, batch_number) DO UPDATE SET
      quantity = public.batches.quantity + EXCLUDED.quantity,
      purchase_price = EXCLUDED.purchase_price,
      selling_price = EXCLUDED.selling_price,
      supplier_id = COALESCE(EXCLUDED.supplier_id, public.batches.supplier_id)
    RETURNING id INTO v_batch_id;

    -- Keep product's default prices synced with latest purchase
    UPDATE public.products
    SET purchase_price = v_p_price, selling_price = v_s_price
    WHERE id = (v_item->>'product_id')::UUID;

    INSERT INTO public.purchase_items (
      purchase_id, product_id, batch_id, quantity, purchase_price, total_price
    ) VALUES (
      v_purchase_id, (v_item->>'product_id')::UUID, v_batch_id, v_qty, v_p_price, v_line_total
    );

    INSERT INTO public.stock_movements (
      product_id, batch_id, movement_type, quantity_change,
      reference_type, reference_id, notes, created_by
    ) VALUES (
      (v_item->>'product_id')::UUID, v_batch_id, 'Stock Added', v_qty,
      'purchase', v_purchase_id, 'Purchase Invoice #' || TRIM(p_invoice_number), auth.uid()
    );
  END LOOP;

  UPDATE public.purchases SET total_amount = v_total_amount WHERE id = v_purchase_id;

  RETURN jsonb_build_object('purchase_id', v_purchase_id, 'total_amount', v_total_amount);
END;
$$;

-- 4. Process Sale using strict FEFO (First Expiry, First Out) & prevent expired/negative stock
CREATE OR REPLACE FUNCTION public.process_sale_fefo(
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_discount NUMERIC,
  p_payment_method TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sale_id UUID;
  v_invoice_number TEXT;
  v_subtotal NUMERIC(12, 2) := 0;
  v_discount NUMERIC(12, 2) := GREATEST(COALESCE(p_discount, 0), 0);
  v_total_amount NUMERIC(12, 2);
  v_item JSONB;
  v_product_id UUID;
  v_needed_qty INTEGER;
  v_unit_price NUMERIC(12, 2);
  v_available_qty INTEGER;
  v_batch RECORD;
  v_deduct_qty INTEGER;
  v_product_name TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart cannot be empty';
  END IF;

  v_invoice_number := 'INV-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || UPPER(SUBSTRING(gen_random_uuid()::TEXT, 1, 6));

  -- First pass: compute subtotal
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_needed_qty := (v_item->>'quantity')::INTEGER;
    v_unit_price := (v_item->>'selling_price')::NUMERIC(12, 2);
    IF v_needed_qty <= 0 THEN
      RAISE EXCEPTION 'Sale quantity must be positive';
    END IF;
    v_subtotal := v_subtotal + (v_needed_qty * v_unit_price);
  END LOOP;

  IF v_discount > v_subtotal THEN
    RAISE EXCEPTION 'Discount cannot exceed subtotal';
  END IF;

  v_total_amount := v_subtotal - v_discount;

  INSERT INTO public.sales (
    invoice_number, customer_name, customer_phone,
    subtotal, discount, total_amount, payment_method, created_by
  ) VALUES (
    v_invoice_number,
    NULLIF(TRIM(COALESCE(p_customer_name, '')), ''),
    NULLIF(TRIM(COALESCE(p_customer_phone, '')), ''),
    v_subtotal,
    v_discount,
    v_total_amount,
    COALESCE(NULLIF(TRIM(p_payment_method), ''), 'Cash'),
    auth.uid()
  )
  RETURNING id INTO v_sale_id;

  -- Second pass: lock non-expired batches & deduct via FEFO
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_product_id := (v_item->>'product_id')::UUID;
    v_needed_qty := (v_item->>'quantity')::INTEGER;
    v_unit_price := (v_item->>'selling_price')::NUMERIC(12, 2);

    SELECT name INTO v_product_name FROM public.products WHERE id = v_product_id;

    SELECT COALESCE(SUM(quantity), 0) INTO v_available_qty
    FROM public.batches
    WHERE product_id = v_product_id
      AND expiry_date >= CURRENT_DATE
      AND quantity > 0;

    IF v_available_qty < v_needed_qty THEN
      RAISE EXCEPTION 'Insufficient active non-expired stock for "%": requested %, available %',
        COALESCE(v_product_name, v_product_id::TEXT), v_needed_qty, v_available_qty;
    END IF;

    FOR v_batch IN
      SELECT *
      FROM public.batches
      WHERE product_id = v_product_id
        AND expiry_date >= CURRENT_DATE
        AND quantity > 0
      ORDER BY expiry_date ASC, created_at ASC
      FOR UPDATE
    LOOP
      EXIT WHEN v_needed_qty <= 0;

      v_deduct_qty := LEAST(v_batch.quantity, v_needed_qty);

      UPDATE public.batches
      SET quantity = quantity - v_deduct_qty
      WHERE id = v_batch.id;

      INSERT INTO public.sale_items (
        sale_id, product_id, batch_id, quantity, selling_price, total_price
      ) VALUES (
        v_sale_id, v_product_id, v_batch.id, v_deduct_qty, v_unit_price, v_deduct_qty * v_unit_price
      );

      INSERT INTO public.stock_movements (
        product_id, batch_id, movement_type, quantity_change,
        reference_type, reference_id, notes, created_by
      ) VALUES (
        v_product_id, v_batch.id, 'Stock Sold', -v_deduct_qty,
        'sale', v_sale_id, 'Sale Invoice #' || v_invoice_number || ' (FEFO Batch ' || v_batch.batch_number || ')', auth.uid()
      );

      v_needed_qty := v_needed_qty - v_deduct_qty;
    END LOOP;
  END LOOP;

  RETURN jsonb_build_object(
    'sale_id', v_sale_id,
    'invoice_number', v_invoice_number,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'total_amount', v_total_amount
  );
END;
$$;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT SELECT ON public.product_inventory_summary TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_product_with_batch(
  text, text, text, uuid, uuid, text, text, text, numeric, numeric, integer, text, integer, text, date, date, uuid
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_batch_stock(uuid, text, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_purchase(uuid, text, date, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.process_sale_fefo(text, text, numeric, text, jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';


-- PharmaStock: Default 14 Main Categories & Subcategories Seed Script
-- Safe to re-run (idempotent via ON CONFLICT DO NOTHING)

INSERT INTO public.categories (name, description, icon, sort_order) VALUES
  ('Medicines', 'Prescription and OTC tablets, capsules, and oral therapeutics', 'Pill', 1),
  ('Syrups', 'Liquid oral formulations, suspensions, and tonics', 'FlaskConical', 2),
  ('Injections', 'Sterile vials, ampoules, IV fluids, and injectables', 'Syringe', 3),
  ('Creams & Ointments', 'Topical dermatological creams, gels, and medicated lotions', 'Droplets', 4),
  ('Cosmetics & Skincare', 'Clinical skincare, cleansers, sunscreens, and dermatological care', 'Sparkles', 5),
  ('Baby Care & Cosmetics', 'Infant nutrition, gentle washes, diaper care, and baby lotions', 'Baby', 6),
  ('Personal Care', 'Daily hygiene, body care, sanitizers, and grooming essentials', 'HeartHandshake', 7),
  ('Medical Devices & Equipment', 'Diagnostic monitors, thermometers, nebulizers, and aids', 'Stethoscope', 8),
  ('First Aid & Wound Care', 'Dressings, antiseptics, bandages, and emergency kits', 'Cross', 9),
  ('Surgical & Disposable Items', 'Sterile gloves, syringes, PPE, and surgical consumables', 'ShieldPlus', 10),
  ('Eye & Ear Care', 'Ophthalmic drops, ear solutions, and lens care', 'Eye', 11),
  ('Women''s Healthcare', 'Feminine hygiene, maternity care, and diagnostic kits', 'HeartPulse', 12),
  ('Nutrition & Health Drinks', 'Clinical nutrition, protein powders, and electrolyte drinks', 'CupSoda', 13),
  ('Dental Care', 'Medicated toothpastes, mouthwashes, and oral care products', 'Smile', 14)
ON CONFLICT (name) DO NOTHING;

-- Helper block to seed subcategories for all 14 main categories
DO $$
DECLARE
  v_cat_id UUID;
BEGIN
  -- 1. Medicines
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Medicines';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Tablets', 'Solid compressed oral dosage tablets', 1),
    (v_cat_id, 'Capsules', 'Hard and soft gelatin capsule formulations', 2),
    (v_cat_id, 'Antibiotics', 'Antibacterial and antimicrobial medications', 3),
    (v_cat_id, 'Painkillers', 'Analgesics and anti-inflammatory medicines', 4),
    (v_cat_id, 'Antacids', 'Gastro-protective and acidity relief medicines', 5),
    (v_cat_id, 'Vitamins & Supplements', 'Multivitamins, minerals, and nutritional tablets', 6),
    (v_cat_id, 'Allergy Medicines', 'Antihistamines and anti-allergic therapies', 7),
    (v_cat_id, 'Diabetes Medicines', 'Oral hypoglycemics and glycemic control', 8),
    (v_cat_id, 'BP & Heart Medicines', 'Antihypertensives and cardiovascular care', 9)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 2. Syrups
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Syrups';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Cough Syrups', 'Expectorants, antitussives, and soothing syrups', 1),
    (v_cat_id, 'Cold Syrups', 'Decongestant and cold relief syrups', 2),
    (v_cat_id, 'Fever Syrups', 'Antipyretic oral suspensions', 3),
    (v_cat_id, 'Digestive Syrups', 'Digestive enzymes and antacid suspensions', 4),
    (v_cat_id, 'Vitamin Syrups', 'Multivitamin and iron tonics', 5),
    (v_cat_id, 'Paediatric Syrups', 'Child-friendly oral drops and syrups', 6)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 3. Injections
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Injections';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Antibiotic Injections', 'Parenteral antibiotic vials and ampoules', 1),
    (v_cat_id, 'IV Fluids & Electrolytes', 'Saline, dextrose, and infusion solutions', 2),
    (v_cat_id, 'Insulin & Diabetes Injections', 'Insulin pens, vials, and cartridges', 3),
    (v_cat_id, 'Pain & Anti-inflammatory Injections', 'Injectable analgesics and antispasmodics', 4),
    (v_cat_id, 'Vitamin Injections', 'Vitamin B12, D3, and iron injectables', 5),
    (v_cat_id, 'Vaccines', 'Immunization vaccines (cold-chain)', 6)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 4. Creams & Ointments
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Creams & Ointments';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Skin Creams', 'Dermatological and barrier skin creams', 1),
    (v_cat_id, 'Antifungal Creams', 'Topical antifungal treatments', 2),
    (v_cat_id, 'Antibiotic Ointments', 'Topical antibacterial ointments', 3),
    (v_cat_id, 'Pain Relief Gels', 'Topical analgesic gels and sprays', 4),
    (v_cat_id, 'Burn Creams', 'Soothing antimicrobial burn dressings', 5),
    (v_cat_id, 'Moisturising Creams', 'Emollients and dry skin therapy', 6),
    (v_cat_id, 'Medicated Lotions', 'Calamine and therapeutic lotions', 7)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 5. Cosmetics & Skincare
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Cosmetics & Skincare';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Face Cleansers & Washes', 'Gentle dermatological facial cleansers', 1),
    (v_cat_id, 'Sunscreens & UV Care', 'Broad-spectrum SPF lotions and gels', 2),
    (v_cat_id, 'Serums & Toners', 'Active vitamin C, niacinamide, and hyaluronic serums', 3),
    (v_cat_id, 'Lip Care', 'Medicated lip balms and SPF lip protectants', 4),
    (v_cat_id, 'Anti-Acne Care', 'Salicylic and benzoyl peroxide skincare', 5),
    (v_cat_id, 'Hair & Scalp Care', 'Anti-hairfall serums and medicated scalp care', 6)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 6. Baby Care & Cosmetics
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Baby Care & Cosmetics';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Baby Lotions & Creams', 'Hypoallergenic baby moisturizers', 1),
    (v_cat_id, 'Baby Wash & Shampoo', 'Tear-free infant cleansers and shampoos', 2),
    (v_cat_id, 'Diaper Rash Creams', 'Zinc oxide soothing barrier creams', 3),
    (v_cat_id, 'Baby Powders & Oils', 'Gentle massage oils and talc-free powders', 4),
    (v_cat_id, 'Infant Formula & Feeding', 'Infant milk formulas and feeding bottles', 5),
    (v_cat_id, 'Baby Wipes & Diapers', 'Alcohol-free baby wipes and diapers', 6)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 7. Personal Care
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Personal Care';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Soaps & Body Wash', 'Antibacterial and moisturizing bath bars', 1),
    (v_cat_id, 'Deodorants & Roll-ons', 'Skin-safe antiperspirants and roll-ons', 2),
    (v_cat_id, 'Hand Sanitizers & Hygiene', 'Alcohol rubs, handwashes, and wipes', 3),
    (v_cat_id, 'Shampoos & Conditioners', 'Anti-dandruff and daily hair care', 4),
    (v_cat_id, 'Shaving & Grooming', 'Razors, foams, and after-shave care', 5)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 8. Medical Devices & Equipment
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Medical Devices & Equipment';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'BP Monitors', 'Digital and aneroid blood pressure monitors', 1),
    (v_cat_id, 'Glucometers & Test Strips', 'Blood glucose meters, lancets, and strips', 2),
    (v_cat_id, 'Thermometers', 'Digital and infrared thermometers', 3),
    (v_cat_id, 'Nebulizers & Inhalers', 'Compressor nebulizers and spacer devices', 4),
    (v_cat_id, 'Pulse Oximeters', 'Fingertip SpO2 and heart-rate monitors', 5),
    (v_cat_id, 'Mobility & Support Aids', 'Knee braces, belts, and orthopedic supports', 6)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 9. First Aid & Wound Care
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'First Aid & Wound Care';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Bandages & Gauze', 'Crepe bandages, sterile gauze, and pads', 1),
    (v_cat_id, 'Antiseptic Liquids & Solutions', 'Povidone-iodine, chlorhexidine, and hydrogen peroxide', 2),
    (v_cat_id, 'Adhesive Plasters & Tapes', 'Washproof strips and surgical micropore tapes', 3),
    (v_cat_id, 'Cotton & Swabs', 'Absorbent cotton rolls and sterile swabs', 4),
    (v_cat_id, 'First Aid Kits', 'Complete home and travel emergency kits', 5)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 10. Surgical & Disposable Items
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Surgical & Disposable Items';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Surgical Gloves', 'Sterile latex and nitrile examination gloves', 1),
    (v_cat_id, 'Syringes & Needles', 'Single-use sterile syringes and hypodermic needles', 2),
    (v_cat_id, 'Face Masks & PPE', 'N95 respirators, 3-ply masks, and gowns', 3),
    (v_cat_id, 'IV Cannulas & Catheters', 'IV sets, cannulas, and urology disposables', 4),
    (v_cat_id, 'Surgical Sutures & Blades', 'Sterile sutures, scalpels, and blades', 5)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 11. Eye & Ear Care
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Eye & Ear Care';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Lubricating Eye Drops', 'Artificial tears and dry eye relief drops', 1),
    (v_cat_id, 'Antibiotic Eye Drops', 'Ophthalmic antimicrobial and anti-allergy drops', 2),
    (v_cat_id, 'Ear Drops & Wax Removers', 'Otic drops and earwax softening solutions', 3),
    (v_cat_id, 'Contact Lens Solutions', 'Multi-purpose lens disinfecting solutions', 4),
    (v_cat_id, 'Eye Wash & Pads', 'Sterile eye pads and irrigating solutions', 5)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 12. Women's Healthcare
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Women''s Healthcare';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Sanitary Pads & Hygiene', 'Sanitary napkins, tampons, and menstrual cups', 1),
    (v_cat_id, 'Pregnancy & Ovulation Kits', 'Rapid home diagnostic test strips', 2),
    (v_cat_id, 'Iron & Folic Supplements', 'Women''s hematinic and calcium supplements', 3),
    (v_cat_id, 'Intimate Hygiene Wash', 'pH-balanced feminine intimate washes', 4),
    (v_cat_id, 'Prenatal & Maternity Care', 'Maternity nutrition and nursing essentials', 5)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 13. Nutrition & Health Drinks
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Nutrition & Health Drinks';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Protein Powders', 'Whey, soy, and clinical protein supplements', 1),
    (v_cat_id, 'Energy & Electrolyte Drinks', 'ORS sachets and rehydration formulas', 2),
    (v_cat_id, 'Diabetic Nutrition', 'Low-GI nutritional meal replacements', 3),
    (v_cat_id, 'Weight Management', 'Fiber blends and nutrition shakes', 4),
    (v_cat_id, 'Herbal & Immunity Drinks', 'Ayurvedic kadha and immunity boosters', 5)
  ON CONFLICT (category_id, name) DO NOTHING;

  -- 14. Dental Care
  SELECT id INTO v_cat_id FROM public.categories WHERE name = 'Dental Care';
  INSERT INTO public.subcategories (category_id, name, description, sort_order) VALUES
    (v_cat_id, 'Medicated Toothpaste', 'Desensitizing and fluoride dental pastes', 1),
    (v_cat_id, 'Antiseptic Mouthwash', 'Chlorhexidine and herbal oral rinses', 2),
    (v_cat_id, 'Toothbrushes & Interdental', 'Soft-bristle and orthodontic brushes', 3),
    (v_cat_id, 'Dental Floss & Picks', 'Waxed floss and interdental picks', 4),
    (v_cat_id, 'Gum & Ulcer Gels', 'Topical oral pain and mouth ulcer gels', 5)
  ON CONFLICT (category_id, name) DO NOTHING;
END $$;
