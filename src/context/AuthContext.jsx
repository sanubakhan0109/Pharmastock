import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (userId) => {
    if (!userId) {
      setProfile(null);
      return;
    }

    try {
      const currentProfile = await authService.getProfile(userId);
      setProfile(currentProfile);
    } catch (error) {
      console.error('Failed to load user profile:', error);
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const initializeSession = async () => {
      try {
        const currentSession = await authService.getSession();
        if (!mounted) return;
        setSession(currentSession);
        if (currentSession?.user?.id) {
          await loadProfile(currentSession.user.id);
        }
      } catch (error) {
        console.error('Failed to restore authentication session:', error);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initializeSession();
    const { data } = authService.onAuthStateChange(async (newSession) => {
      if (!mounted) return;
      setSession(newSession);
      if (newSession?.user?.id) {
        await loadProfile(newSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      data?.subscription?.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = async (email, password) => {
    const result = await authService.signIn(email, password);
    setSession(result.session);
    if (result.user?.id) await loadProfile(result.user.id);
    return result;
  };

  const signUp = async (payload) => {
    const result = await authService.signUp(payload);
    if (result.session) {
      setSession(result.session);
      if (result.user?.id) await loadProfile(result.user.id);
    }
    return result;
  };

  const signOut = async () => {
    await authService.signOut();
    setSession(null);
    setProfile(null);
  };

  const updateProfile = async (updates) => {
    if (!session?.user?.id) return null;
    const updatedProfile = await authService.updateProfile(session.user.id, updates);
    setProfile(updatedProfile);
    return updatedProfile;
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user || null,
        profile,
        loading,
        signIn,
        signUp,
        signOut,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
