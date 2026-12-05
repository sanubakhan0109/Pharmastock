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
