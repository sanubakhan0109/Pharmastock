import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  CalendarClock,
  FileSpreadsheet,
  FolderCog,
  LayoutGrid,
  LogOut,
  Package,
  Pill,
  ReceiptText,
  Settings,
  ShoppingCart,
  Truck,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useInventory } from '../../context/InventoryContext';
import CategoryAccordion from './CategoryAccordion';

const MODULE_LINKS = [
  { to: '/products', label: 'All Products', icon: Package },
  { to: '/stock', label: 'Stock Management', icon: Boxes },
  { to: '/expiry', label: 'Expiry Alerts', icon: CalendarClock },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/purchases', label: 'Purchases', icon: ShoppingCart },
  { to: '/sales', label: 'Sales & Billing', icon: ReceiptText },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/reports', label: 'Reports', icon: FileSpreadsheet },
];

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const { categories, categoriesLoading } = useInventory();
  const { profile, user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const isInventoryRoute = location.pathname === '/' || location.pathname === '/inventory';
  const selectedCategoryId = isInventoryRoute ? searchParams.get('category') : null;
  const selectedSubcategoryId = isInventoryRoute ? searchParams.get('subcategory') : null;

  const [expandedIds, setExpandedIds] = useState(() => new Set());

  // Automatically keep the active category expanded when navigating via URL
  useEffect(() => {
    if (selectedCategoryId) {
      setExpandedIds((prev) => {
        if (prev.has(selectedCategoryId)) return prev;
        const next = new Set(prev);
        next.add(selectedCategoryId);
        return next;
      });
    }
  }, [selectedCategoryId]);

  const toggleExpand = (catId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) {
        next.delete(catId);
      } else {
        next.add(catId);
      }
      return next;
    });
  };

  const handleSelectCategory = (category) => {
    navigate(`/?category=${category.id}`);
    onCloseMobile?.();
  };

  const handleSelectSubcategory = (category, subcategory) => {
    navigate(`/?category=${category.id}&subcategory=${subcategory.id}`);
    onCloseMobile?.();
  };

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Failed to sign out:', error);
    }
  };

  const sidebarContent = (
    <aside className="flex flex-col h-full w-72 bg-[#174C35] text-white select-none">
      {/* Top Brand */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            navigate('/');
            onCloseMobile?.();
          }}
          className="flex items-center gap-3 text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-[#2E8054] flex items-center justify-center shadow-sm border border-white/15">
            <Pill className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight leading-tight">PharmaStock</div>
            <div className="text-[11px] uppercase tracking-wider text-emerald-200/80 font-medium">
              Admin Panel
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-emerald-100 hover:bg-white/10"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto sidebar-scroll px-3 py-4 space-y-6">
        {/* INVENTORY SECTION */}
        <div>
          <div className="px-2 mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200/75">
              Inventory
            </span>
            <button
              type="button"
              onClick={() => {
                navigate('/categories');
                onCloseMobile?.();
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-200 hover:text-white transition-colors"
              title="Manage Categories"
            >
              <FolderCog className="w-3.5 h-3.5" />
              Manage
            </button>
          </div>

          {/* All Inventory Overview link */}
          <button
            type="button"
            onClick={() => {
              navigate('/');
              onCloseMobile?.();
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm mb-1.5 transition-colors ${
              isInventoryRoute && !selectedCategoryId
                ? 'bg-[#E8F4EC] text-[#174C35] font-semibold shadow-xs'
                : 'text-white/90 hover:bg-white/10'
            }`}
          >
            <LayoutGrid
              className={`w-4 h-4 shrink-0 ${
                isInventoryRoute && !selectedCategoryId ? 'text-[#174C35]' : 'text-emerald-200'
              }`}
            />
            <span>Inventory Home</span>
          </button>

          {/* Dynamic Categories Accordion */}
          <div className="space-y-1">
            {categoriesLoading && categories.length === 0 ? (
              <div className="px-3 py-3 space-y-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-8 rounded-lg bg-white/10 animate-pulse" />
                ))}
              </div>
            ) : (
              categories.map((cat) => (
                <CategoryAccordion
                  key={cat.id}
                  category={cat}
                  isExpanded={expandedIds.has(cat.id)}
                  selectedCategoryId={selectedCategoryId}
                  selectedSubcategoryId={selectedSubcategoryId}
                  onToggleExpand={toggleExpand}
                  onSelectCategory={handleSelectCategory}
                  onSelectSubcategory={handleSelectSubcategory}
                />
              ))
            )}
          </div>

          <NavLink
            to="/categories"
            onClick={onCloseMobile}
            className={({ isActive }) =>
              `mt-2 flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-colors ${
                isActive
                  ? 'bg-[#E8F4EC] text-[#174C35] font-semibold'
                  : 'text-emerald-100/90 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <FolderCog className="w-4 h-4 shrink-0" />
            <span>Manage Categories</span>
          </NavLink>
        </div>

        {/* OPERATIONS SECTION */}
        <div>
          <div className="px-2 mb-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-200/75">
            Operations
          </div>
          <nav className="space-y-0.5">
            {MODULE_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onCloseMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-colors ${
                      isActive
                        ? 'bg-[#E8F4EC] text-[#174C35] font-semibold'
                        : 'text-white/90 hover:bg-white/10'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="p-3 border-t border-white/10 bg-[#103726]/60 shrink-0 space-y-2">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="w-9 h-9 rounded-full bg-[#2E8054] flex items-center justify-center shrink-0">
            <UserCircle2 className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold truncate">
              {profile?.full_name || user?.email?.split('@')[0] || 'Admin'}
            </p>
            <p className="text-[11px] text-emerald-200/80 truncate capitalize">
              {profile?.role || 'admin'} • {profile?.pharmacy_name || 'PharmaStock'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <NavLink
            to="/settings"
            onClick={onCloseMobile}
            className={({ isActive }) =>
              `flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                isActive ? 'bg-[#E8F4EC] text-[#174C35]' : 'bg-white/10 hover:bg-white/15 text-white'
              }`
            }
          >
            <Settings className="w-3.5 h-3.5" />
            Settings
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-red-500/80 text-white transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <div className="hidden lg:block fixed inset-y-0 left-0 z-30 w-72 shadow-lg no-print">
        {sidebarContent}
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div className="fixed inset-0 bg-black/50" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
