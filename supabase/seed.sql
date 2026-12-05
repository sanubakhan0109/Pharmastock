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
