import {
  isSandboxAuthToken,
  parseApiJsonResponse,
  shouldPersistAuthToken,
} from './marketplace-logic';

const TOKEN_STORAGE_KEY = 'foodora_bd_auth_token_v1';

let activeToken: string | null = (() => {
  try {
    if (typeof window === 'undefined') return null;
    const saved = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (saved && isSandboxAuthToken(saved)) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }
    return saved;
  } catch {
    return null;
  }
})();

export function setAuthToken(token: string | null, persist = true) {
  activeToken = token;
  try {
    if (typeof window !== 'undefined') {
      if (token && persist && shouldPersistAuthToken(token)) {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } else {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function getAuthToken(): string | null {
  return activeToken;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const safeOptions = options || {};
  let headers: Headers;
  try {
    headers = new Headers(safeOptions.headers || {});
  } catch {
    headers = new Headers();
  }
  if (!headers.has('Content-Type') && safeOptions.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (activeToken) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }

  const res = await fetch(url, {
    ...safeOptions,
    headers,
  });

  const rawText = await res.text().catch(() => '');
  return parseApiJsonResponse(rawText, res.ok, res.status) as T;
}
