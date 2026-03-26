import React, { createContext, useContext, useEffect, useState } from 'react';
import { authService } from '../services/auth.service';
import { getToken } from '../services/api';
import type { Profile } from '../types';

interface AuthContextType {
  user: any | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string, role: 'teacher' | 'student', rollNum?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // On mount, check if there's a stored JWT and restore the session
    checkUser();
  }, []);

  async function checkUser() {
    try {
      const token = getToken();
      if (!token) {
        setLoading(false);
        return;
      }
      // /api/auth/me already returns the full profile — no second call needed
      const currentUser = await authService.getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
        setProfile(currentUser as any);
      }
    } catch (error) {
      console.error('Error checking user:', error);
      // Token may be expired / invalid – clear state
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }

  async function signIn(email: string, password: string) {
    // signIn returns { id, email, profile } — profile is already included
    const result = await authService.signIn(email, password);
    setUser(result);
    setProfile((result as any).profile || result as any);
  }

  async function signUp(email: string, password: string, fullName: string, role: 'teacher' | 'student', rollNum?: string) {
    // signUp returns { id, email, profile } — profile is already included
    const result = await authService.signUp(email, password, fullName, role, rollNum);
    setUser(result);
    setProfile((result as any).profile || result as any);
  }

  async function signOut() {
    await authService.signOut();
    setUser(null);
    setProfile(null);
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
