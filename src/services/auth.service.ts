import { apiFetch, setToken, clearToken } from './api';
import type { Profile, UserRole } from '../types';

export const authService = {
  async signUp(email: string, password: string, fullName: string, role: UserRole, rollNum?: string) {
    const data = await apiFetch<{ token: string; profile: Profile }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, full_name: fullName, role, roll_num: rollNum }),
    });
    setToken(data.token);
    // Return the full profile so AuthContext doesn't need a second API call
    return { id: data.profile.id, email: data.profile.email, profile: data.profile };
  },

  async signIn(email: string, password: string) {
    const data = await apiFetch<{ token: string; profile: Profile }>('/api/auth/signin', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    // Return the full profile so AuthContext doesn't need a second API call
    return { id: data.profile.id, email: data.profile.email, profile: data.profile };
  },

  async signOut() {
    clearToken();
  },

  async getCurrentUser() {
    const token = localStorage.getItem('quizgo_token');
    if (!token) return null;
    try {
      // Return the full profile object so AuthContext can use it directly
      const profile = await apiFetch<Profile>('/api/auth/me');
      return profile;
    } catch {
      return null;
    }
  },

  async getProfile(userId: string): Promise<Profile | null> {
    try {
      const profile = await apiFetch<Profile>(`/api/auth/profile/${userId}`);
      return profile;
    } catch {
      return null;
    }
  },

  async updateProfile(userId: string, updates: Partial<Profile>) {
    const data = await apiFetch<Profile>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    return data;
  },

  // No-op: JWT auth doesn't have real-time auth state changes.
  // AuthContext will poll getCurrentUser on mount instead.
  onAuthStateChange(_callback: (user: any) => void) {
    // Return a dummy subscription object for compatibility
    return { data: { subscription: { unsubscribe: () => {} } } };
  },
};
