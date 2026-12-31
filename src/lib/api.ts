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

  const method = String(safeOptions.method || 'GET').toUpperCase();
  const isIdempotent = method === 'GET' || method === 'HEAD';
  const maxRetries = isIdempotent && !safeOptions.signal ? 2 : 0;

  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const res = await fetch(url, {
        ...safeOptions,
        headers,
      });

      // Retry transient gateway/restart errors for idempotent reads
      if (
        isIdempotent &&
        (res.status === 502 || res.status === 503 || res.status === 504) &&
        attempt < maxRetries
      ) {
        await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
        continue;
      }

      const rawText = await res.text().catch(() => '');
      return parseApiJsonResponse(rawText, res.ok, res.status) as T;
    } catch (err) {
      lastErr = err;
      const isNetworkTypeError =
        err instanceof TypeError ||
        (err instanceof Error && /failed to fetch|networkerror|load failed/i.test(err.message));
      if (!isNetworkTypeError || attempt >= maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
    }
  }
  throw lastErr;
}
