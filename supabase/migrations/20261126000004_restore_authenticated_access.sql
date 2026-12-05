-- Remove the temporary anonymous-access policies and restore the original
-- auth.uid()-guarded inventory RPCs. No tables or inventory data are changed.

REVOKE ALL ON TABLE
  public.categories,
  public.subcategories,
  public.products,
  public.suppliers,
  public.batches,
  public.purchases,
  public.purchase_items,
  public.sales,
  public.sale_items,
  public.stock_movements,
  public.product_inventory_summary
FROM anon;

DROP POLICY IF EXISTS "Anon inventory access" ON public.categories;
DROP POLICY IF EXISTS "Anon inventory access" ON public.subcategories;
DROP POLICY IF EXISTS "Anon inventory access" ON public.products;
DROP POLICY IF EXISTS "Anon inventory access" ON public.suppliers;
DROP POLICY IF EXISTS "Anon inventory access" ON public.batches;
DROP POLICY IF EXISTS "Anon inventory access" ON public.purchases;
DROP POLICY IF EXISTS "Anon inventory access" ON public.purchase_items;
DROP POLICY IF EXISTS "Anon inventory access" ON public.sales;
DROP POLICY IF EXISTS "Anon inventory access" ON public.sale_items;
DROP POLICY IF EXISTS "Anon inventory access" ON public.stock_movements;

DROP POLICY IF EXISTS "Anon can read product images" ON storage.objects;
DROP POLICY IF EXISTS "Anon can upload product images" ON storage.objects;
DROP POLICY IF EXISTS "Anon can update product images" ON storage.objects;
DROP POLICY IF EXISTS "Anon can delete product images" ON storage.objects;

DO $migration$
DECLARE
  function_signature TEXT;
  function_oid REGPROCEDURE;
  function_definition TEXT;
  function_signatures TEXT[] := ARRAY[
    'public.create_product_with_batch(text, text, text, uuid, uuid, text, text, text, numeric, numeric, integer, text, integer, text, date, date, uuid)',
    'public.adjust_batch_stock(uuid, text, integer, text)',
    'public.record_purchase(uuid, text, date, text, jsonb)',
    'public.process_sale_fefo(text, text, numeric, text, jsonb)'
  ];
BEGIN
  FOREACH function_signature IN ARRAY function_signatures LOOP
    function_oid := to_regprocedure(function_signature);
    IF function_oid IS NULL THEN
      RAISE EXCEPTION 'Expected inventory function % was not found', function_signature;
    END IF;

    function_definition := pg_get_functiondef(function_oid);
    function_definition := replace(function_definition, 'IF FALSE THEN', 'IF auth.uid() IS NULL THEN');
    function_definition := replace(
      function_definition,
      'IF auth.role() IS DISTINCT FROM ''service_role'' THEN',
      'IF auth.uid() IS NULL THEN'
    );
    function_definition := replace(function_definition, 'NULL::uuid', 'auth.uid()');
    EXECUTE function_definition;
  END LOOP;
END
$migration$;

GRANT EXECUTE ON FUNCTION public.create_product_with_batch(
  text, text, text, uuid, uuid, text, text, text, numeric, numeric, integer, text, integer, text, date, date, uuid
) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.adjust_batch_stock(uuid, text, integer, text) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_purchase(uuid, text, date, text, jsonb) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.process_sale_fefo(text, text, numeric, text, jsonb) TO PUBLIC;

NOTIFY pgrst, 'reload schema';
