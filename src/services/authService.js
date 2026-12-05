import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  getSandboxSession,
  loadSandboxDb,
  saveSandboxDb,
  setSandboxSession,
} from '../lib/localSandboxDb';

export const authService = {
  async getSession() {
    if (!isSupabaseConfigured) {
      return getSandboxSession();
    }
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  },

  onAuthStateChange(callback) {
    if (!isSupabaseConfigured) {
      return { data: { subscription: { unsubscribe: () => {} } } };
    }
    return supabase.auth.onAuthStateChange((_event, session) => {
      callback(session);
    });
  },

  async signIn(email, password) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      const profile = db.profiles[0];
      const session = {
        user: {
          id: profile.id,
          email: email || profile.email,
        },
      };
      setSandboxSession(session);
      return { session, user: session.user };
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },

  async signUp({ email, password, fullName, pharmacyName }) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      db.profiles[0] = {
        ...db.profiles[0],
        full_name: fullName || db.profiles[0].full_name,
        email: email || db.profiles[0].email,
        pharmacy_name: pharmacyName || db.profiles[0].pharmacy_name,
      };
      saveSandboxDb(db);
      const session = { user: { id: db.profiles[0].id, email: db.profiles[0].email } };
      setSandboxSession(session);
      return { session, user: session.user };
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, role: 'admin', pharmacy_name: pharmacyName },
      },
    });
    if (error) throw error;
    return data;
  },

  async signOut() {
    if (!isSupabaseConfigured) {
      setSandboxSession(null);
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },

  async getProfile(userId) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      return db.profiles[0];
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async updateProfile(userId, updates) {
    if (!isSupabaseConfigured) {
      const db = loadSandboxDb();
      db.profiles[0] = {
        ...db.profiles[0],
        ...updates,
        updated_at: new Date().toISOString(),
      };
      saveSandboxDb(db);
      return db.profiles[0];
    }
    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: updates.full_name,
        pharmacy_name: updates.pharmacy_name,
        phone: updates.phone,
        role: updates.role,
      })
      .eq('id', userId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },
};
