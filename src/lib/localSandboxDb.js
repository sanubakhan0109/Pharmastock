/**
 * Local Sandbox Store — ONLY used when VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY
 * are not configured in .env. Mirrors the Supabase PostgreSQL schema & RPC logic
 * in browser localStorage so the entire workflow can be evaluated before connecting
 * a live Supabase project.
 */

const STORAGE_KEY = 'pharmastock_sandbox_db_v1';
const SESSION_KEY = 'pharmastock_sandbox_session_v1';

const uuid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });

const SEED_CATEGORIES = [
  {
    name: 'Medicines',
    description: 'Prescription and OTC tablets, capsules, and oral therapeutics',
    icon: 'Pill',
    subs: [
      'Tablets',
      'Capsules',
      'Antibiotics',
      'Painkillers',
      'Antacids',
      'Vitamins & Supplements',
      'Allergy Medicines',
      'Diabetes Medicines',
      'BP & Heart Medicines',
    ],
  },
  {
    name: 'Syrups',
    description: 'Liquid oral formulations, suspensions, and tonics',
    icon: 'FlaskConical',
    subs: ['Cough Syrups', 'Cold Syrups', 'Fever Syrups', 'Digestive Syrups', 'Vitamin Syrups', 'Paediatric Syrups'],
  },
  {
    name: 'Injections',
    description: 'Sterile vials, ampoules, IV fluids, and injectables',
    icon: 'Syringe',
    subs: [
      'Antibiotic Injections',
      'IV Fluids & Electrolytes',
      'Insulin & Diabetes Injections',
      'Pain & Anti-inflammatory Injections',
      'Vitamin Injections',
      'Vaccines',
    ],
  },
  {
    name: 'Creams & Ointments',
    description: 'Topical dermatological creams, gels, and medicated lotions',
    icon: 'Droplets',
    subs: [
      'Skin Creams',
      'Antifungal Creams',
      'Antibiotic Ointments',
      'Pain Relief Gels',
      'Burn Creams',
      'Moisturising Creams',
      'Medicated Lotions',
    ],
  },
  {
    name: 'Cosmetics & Skincare',
    description: 'Clinical skincare, cleansers, sunscreens, and dermatological care',
    icon: 'Sparkles',
    subs: ['Face Cleansers & Washes', 'Sunscreens & UV Care', 'Serums & Toners', 'Lip Care', 'Anti-Acne Care', 'Hair & Scalp Care'],
  },
  {
    name: 'Baby Care & Cosmetics',
    description: 'Infant nutrition, gentle washes, diaper care, and baby lotions',
    icon: 'Baby',
    subs: [
      'Baby Lotions & Creams',
      'Baby Wash & Shampoo',
      'Diaper Rash Creams',
      'Baby Powders & Oils',
      'Infant Formula & Feeding',
      'Baby Wipes & Diapers',
    ],
  },
  {
    name: 'Personal Care',
    description: 'Daily hygiene, body care, sanitizers, and grooming essentials',
    icon: 'HeartHandshake',
    subs: ['Soaps & Body Wash', 'Deodorants & Roll-ons', 'Hand Sanitizers & Hygiene', 'Shampoos & Conditioners', 'Shaving & Grooming'],
  },
  {
    name: 'Medical Devices & Equipment',
    description: 'Diagnostic monitors, thermometers, nebulizers, and aids',
    icon: 'Stethoscope',
    subs: ['BP Monitors', 'Glucometers & Test Strips', 'Thermometers', 'Nebulizers & Inhalers', 'Pulse Oximeters', 'Mobility & Support Aids'],
  },
  {
    name: 'First Aid & Wound Care',
    description: 'Dressings, antiseptics, bandages, and emergency kits',
    icon: 'Cross',
    subs: ['Bandages & Gauze', 'Antiseptic Liquids & Solutions', 'Adhesive Plasters & Tapes', 'Cotton & Swabs', 'First Aid Kits'],
  },
  {
    name: 'Surgical & Disposable Items',
    description: 'Sterile gloves, syringes, PPE, and surgical consumables',
    icon: 'ShieldPlus',
    subs: ['Surgical Gloves', 'Syringes & Needles', 'Face Masks & PPE', 'IV Cannulas & Catheters', 'Surgical Sutures & Blades'],
  },
  {
    name: 'Eye & Ear Care',
    description: 'Ophthalmic drops, ear solutions, and lens care',
    icon: 'Eye',
    subs: ['Lubricating Eye Drops', 'Antibiotic Eye Drops', 'Ear Drops & Wax Removers', 'Contact Lens Solutions', 'Eye Wash & Pads'],
  },
  {
    name: "Women's Healthcare",
    description: 'Feminine hygiene, maternity care, and diagnostic kits',
    icon: 'HeartPulse',
    subs: ['Sanitary Pads & Hygiene', 'Pregnancy & Ovulation Kits', 'Iron & Folic Supplements', 'Intimate Hygiene Wash', 'Prenatal & Maternity Care'],
  },
  {
    name: 'Nutrition & Health Drinks',
    description: 'Clinical nutrition, protein powders, and electrolyte drinks',
    icon: 'CupSoda',
    subs: ['Protein Powders', 'Energy & Electrolyte Drinks', 'Diabetic Nutrition', 'Weight Management', 'Herbal & Immunity Drinks'],
  },
  {
    name: 'Dental Care',
    description: 'Medicated toothpastes, mouthwashes, and oral care products',
    icon: 'Smile',
    subs: ['Medicated Toothpaste', 'Antiseptic Mouthwash', 'Toothbrushes & Interdental', 'Dental Floss & Picks', 'Gum & Ulcer Gels'],
  },
];

function createInitialDb() {
  const now = new Date().toISOString();
  const categories = [];
  const subcategories = [];

  SEED_CATEGORIES.forEach((cat, idx) => {
    const catId = uuid();
    categories.push({
      id: catId,
      name: cat.name,
      description: cat.description,
      icon: cat.icon,
      sort_order: idx + 1,
      created_at: now,
    });
    cat.subs.forEach((subName, sIdx) => {
      subcategories.push({
        id: uuid(),
        category_id: catId,
        name: subName,
        description: `${subName} under ${cat.name}`,
        sort_order: sIdx + 1,
        created_at: now,
      });
    });
  });

  return {
    profiles: [createSandboxProfile(now)],
    categories,
    subcategories,
    products: [],
    suppliers: [],
    batches: [],
    purchases: [],
    purchase_items: [],
    sales: [],
    sale_items: [],
    stock_movements: [],
  };
}

function createSandboxProfile(now = new Date().toISOString()) {
  return {
    id: 'sandbox-admin-1',
    full_name: 'Dr. Arjun Mehta',
    email: 'admin@pharmastock.local',
    role: 'admin',
    pharmacy_name: 'PharmaStock Central Pharmacy',
    phone: '+91 98765 43210',
    created_at: now,
    updated_at: now,
  };
}

export function loadSandboxDb() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initial = createInitialDb();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    const db = JSON.parse(raw);
    if (!Array.isArray(db.profiles) || db.profiles.length === 0) {
      db.profiles = [createSandboxProfile()];
      saveSandboxDb(db);
    }
    return db;
  } catch {
    const initial = createInitialDb();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
}

export function saveSandboxDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function resetSandboxDb() {
  const initial = createInitialDb();
  saveSandboxDb(initial);
  return initial;
}

export function getSandboxSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setSandboxSession(session) {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

export function computeProductInventorySummary(db) {
  const today = new Date().toISOString().split('T')[0];
  const catMap = Object.fromEntries(db.categories.map((c) => [c.id, c]));
  const subMap = Object.fromEntries(db.subcategories.map((s) => [s.id, s]));

  return db.products.map((p) => {
    const pBatches = db.batches.filter((b) => b.product_id === p.id);
    const activeBatches = pBatches.filter((b) => b.expiry_date >= today);
    const expiredBatches = pBatches.filter((b) => b.expiry_date < today);

    const available_stock = activeBatches.reduce((sum, b) => sum + Number(b.quantity || 0), 0);
    const total_stock = pBatches.reduce((sum, b) => sum + Number(b.quantity || 0), 0);
    const expired_stock = expiredBatches.reduce((sum, b) => sum + Number(b.quantity || 0), 0);

    const positiveActiveDates = activeBatches
      .filter((b) => Number(b.quantity) > 0 && b.expiry_date)
      .map((b) => b.expiry_date)
      .sort();

    const cat = catMap[p.category_id];
    const sub = subMap[p.subcategory_id];

    return {
      ...p,
      category_name: cat?.name || 'Uncategorized',
      category_icon: cat?.icon || 'Pill',
      subcategory_name: sub?.name || 'General',
      available_stock,
      total_stock,
      expired_stock,
      nearest_expiry_date: positiveActiveDates[0] || null,
      batch_count: pBatches.length,
    };
  });
}

export { uuid };
