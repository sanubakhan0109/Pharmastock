import { useEffect, useState } from 'react';
import { CheckCircle2, Database, RotateCcw, Save } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { resetSandboxDb } from '../lib/localSandboxDb';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';

export default function Settings() {
  const { profile, user, updateProfile } = useAuth();
  const { notifyInventoryChanged } = useInventory();
  const toast = useToast();

  const [fullName, setFullName] = useState('');
  const [pharmacyName, setPharmacyName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name || '');
    setPharmacyName(profile?.pharmacy_name || '');
    setPhone(profile?.phone || '');
  }, [profile]);

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        full_name: fullName,
        pharmacy_name: pharmacyName,
        phone,
        role: profile?.role || 'admin',
      });
      toast.success('Profile settings updated');
    } catch (error) {
      toast.error(error.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const handleResetSandbox = async () => {
    resetSandboxDb();
    await notifyInventoryChanged();
    toast.success('Local preview database reset to default 14 categories & subcategories');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
        <h1 className="text-2xl font-bold text-[#202A25]">Settings & Admin Profile</h1>
        <p className="text-sm text-[#7B8580] mt-1">
          Manage your pharmacy identity, administrator profile, and database connection status.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-3">
        <h2 className="text-base font-semibold text-[#202A25] flex items-center gap-2">
          <Database className="w-4 h-4 text-[#2E8054]" />
          Backend Connection
        </h2>
        {isSupabaseConfigured ? (
          <div className="p-4 rounded-xl bg-[#E8F4EC] border border-[#2E8054]/25 flex items-center gap-3 text-sm text-[#174C35]">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <div>
              <div className="font-semibold">Connected to Live Supabase Project</div>
              <div className="text-xs opacity-80">
                PostgreSQL RLS, Auth, Storage, and atomic RPCs are active.
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3 text-xs text-amber-900">
            <div>
              <div className="font-semibold text-sm">Preview Sandbox Mode Active</div>
              <p className="mt-1">
                Configure <code className="bg-amber-100 px-1 rounded">VITE_SUPABASE_URL</code> and{' '}
                <code className="bg-amber-100 px-1 rounded">VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
                <code className="bg-amber-100 px-1 rounded">.env</code> and run the SQL migrations in{' '}
                <code className="bg-amber-100 px-1 rounded">supabase/migrations/</code> to connect your live Supabase PostgreSQL database.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetSandbox}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-200/70 hover:bg-amber-200 text-amber-950 font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Preview Storage
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-4">
        <h2 className="text-base font-semibold text-[#202A25]">Admin Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Email</label>
            <input
              type="email"
              value={user?.email || profile?.email || ''}
              disabled
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-100 text-sm text-[#7B8580]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Pharmacy Name</label>
            <input
              type="text"
              value={pharmacyName}
              onChange={(event) => setPharmacyName(event.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#202A25] mb-1">Contact Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
            />
          </div>
        </div>
        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white text-sm font-semibold"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
