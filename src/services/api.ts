// Centralized HTTP client for the QuizGo REST API (replaces Supabase client)

const API_BASE = import.meta.env.VITE_API_URL || '';

export function getToken(): string | null {
  return localStorage.getItem('quizgo_token');
}

export function setToken(token: string) {
  localStorage.setItem('quizgo_token', token);
}

export function clearToken() {
  localStorage.removeItem('quizgo_token');
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  // Handle 401 → clear token (session expired)
  if (res.status === 401) {
    clearToken();
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || body.message || `API error ${res.status}`);
  }

  // Some endpoints return 204 No Content
  if (res.status === 204) return undefined as any;

  return res.json();
}
