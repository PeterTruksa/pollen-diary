const API_BASE = import.meta.env.VITE_API_URL || '';

function getToken(): string | null {
  return localStorage.getItem('pollen-diary-token');
}

export function setToken(token: string) {
  localStorage.setItem('pollen-diary-token', token);
}

export function clearToken() {
  localStorage.removeItem('pollen-diary-token');
}

export function isLoggedIn(): boolean {
  return !!getToken();
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Chyba servera' }));
    throw new Error((err as { error: string }).error || `HTTP ${res.status}`);
  }
  return res.json();
}

// Auth
export const register = (data: {
  pin: string;
  location_name?: string;
  latitude?: number;
  longitude?: number;
}) => request<{ id: string; token: string }>('/api/auth/register', { method: 'POST', body: JSON.stringify(data) });

export const login = (pin: string) =>
  request<{ id: string; token: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ pin }) });

// Settings
export const getSettings = () => request<{ user: any; allergens: any[] }>('/api/settings');
export const updateLocation = (data: { location_name: string; latitude: number; longitude: number }) =>
  request('/api/settings/location', { method: 'PUT', body: JSON.stringify(data) });
export const updateAllergens = (allergens: { allergen_name: string; confidence: string }[]) =>
  request('/api/settings/allergens', { method: 'PUT', body: JSON.stringify({ allergens }) });
export const savePushSubscription = (subscription: PushSubscription) =>
  request('/api/settings/push', { method: 'PUT', body: JSON.stringify({ subscription }) });
export const deletePushSubscription = () =>
  request('/api/settings/push', { method: 'DELETE' });

// Entries
export const saveEntry = (data: Record<string, any>) =>
  request('/api/entries', { method: 'POST', body: JSON.stringify(data) });
export const getEntry = (year: number, week: number) =>
  request<any | null>(`/api/entries/${year}/${week}`);
export const getEntries = (year: number) =>
  request<any[]>(`/api/entries/${year}`);

// Pollen
export const getCurrentPollen = () => request<any[]>('/api/pollen/current');
export const refreshPollen = () => request<any[]>('/api/pollen/refresh', { method: 'POST' });
export const getPollenYear = (year: number) => request<any[]>(`/api/pollen/${year}`);

// Summary
export const getSummary = (year: number) => request<any>(`/api/summary/${year}`);
