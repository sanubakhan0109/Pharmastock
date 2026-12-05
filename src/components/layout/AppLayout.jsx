import { useState } from 'react';
import { Menu, Plus, Database } from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useInventory } from '../../context/InventoryContext';
import Sidebar from '../sidebar/Sidebar';
import SearchBar from './SearchBar';
import AddItemModal from '../products/AddItemModal';

export default function AppLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { openAddItemModal } = useInventory();

  return (
    <div className="min-h-screen bg-[#F8FAF9] text-[#202A25]">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      {/* Main Content Wrapper */}
      <div className="lg:pl-72 flex flex-col min-h-screen">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-gray-200 px-4 sm:px-6 py-3 no-print">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-gray-200 text-[#202A25] hover:bg-gray-50"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <SearchBar />
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {!isSupabaseConfigured && (
                <span
                  className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium"
                  title="VITE_SUPABASE_URL is not set in .env; using local browser preview storage"
                >
                  <Database className="w-3.5 h-3.5" />
                  Preview Sandbox
                </span>
              )}

              <button
                type="button"
                onClick={() => openAddItemModal()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Item</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main View */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>

      {/* Global Add Item Modal */}
      <AddItemModal />
    </div>
  );
}
