import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { classifyGoogleMapsErrorMessage, type GoogleMapsErrorKind } from './lib/marketplace-logic';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    registerSW({ immediate: true });
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        regs.forEach((reg) => {
          void reg.unregister();
        });
      })
      .catch(() => {
        // ignore restricted iframe contexts
      });
    if (typeof caches !== 'undefined') {
      caches
        .keys()
        .then((keys) => {
          keys
            .filter((k) => k.startsWith('workbox-') || k.includes('catalog-cache'))
            .forEach((k) => {
              void caches.delete(k);
            });
        })
        .catch(() => {
          // ignore restricted iframe contexts
        });
    }
  }
}

const GMP_BLOCK_KEY = 'foodora_gmp_quota_blocked_until';
const GMP_QUOTA_TTL_MS = 12 * 60 * 60 * 1000;
const GMP_AUTH_TTL_MS = 30 * 60 * 1000;

function markGoogleMapsBlocked(kind: GoogleMapsErrorKind) {
  const win = window as unknown as {
    __foodoraGmpBlocked?: boolean;
    __foodoraGmpBlockKind?: GoogleMapsErrorKind;
  };
  win.__foodoraGmpBlocked = true;
  win.__foodoraGmpBlockKind = kind;
  const until = String(Date.now() + (kind === 'quota' ? GMP_QUOTA_TTL_MS : GMP_AUTH_TTL_MS));
  try {
    sessionStorage.setItem(GMP_BLOCK_KEY, until);
  } catch {
    // ignore private storage restrictions
  }
  if (kind === 'quota') {
    try {
      localStorage.setItem(GMP_BLOCK_KEY, until);
    } catch {
      // ignore private storage restrictions
    }
  }
  window.dispatchEvent(new CustomEvent(kind === 'quota' ? 'gmp-quota-exceeded' : 'gm_authFailure'));
}

// Google Maps Platform Quota / Auth failure global listeners
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  markGoogleMapsBlocked('auth');
};

const origError = console.error;
const origWarn = console.warn;
console.error = (...args: unknown[]) => {
  const msg = args
    .map((a) => (a instanceof Error ? `${a.message} ${a.stack || ''}` : String(a)))
    .join(' ');
  const gmpKind = classifyGoogleMapsErrorMessage(msg);
  if (gmpKind) {
    markGoogleMapsBlocked(gmpKind);
    origWarn.call(
      console,
      gmpKind === 'quota'
        ? '[Map Fallback] Google Maps daily quota reached — switched cleanly to OpenStreetMap.'
        : '[Map Fallback] Google Maps key/auth unavailable — switched cleanly to OpenStreetMap.'
    );
    return;
  }
  origError.apply(console, args);
};

window.addEventListener('error', (ev) => {
  const src = String(ev.filename || '');
  const msg = String(ev.message || '');
  const gmpKind = classifyGoogleMapsErrorMessage(msg);
  if (gmpKind) {
    ev.preventDefault();
    markGoogleMapsBlocked(gmpKind);
    return;
  }
  if (
    src.includes('maps.googleapis.com') ||
    (msg.includes('IntersectionObserver') && src.includes('maps.googleapis.com'))
  ) {
    ev.preventDefault();
    markGoogleMapsBlocked('auth');
  }
});

window.addEventListener('unhandledrejection', (ev) => {
  const reason = ev.reason;
  const text = `${String(reason?.message || reason || '')} ${String(reason?.stack || '')}`;
  const gmpKind = classifyGoogleMapsErrorMessage(text);
  if (gmpKind) {
    ev.preventDefault();
    markGoogleMapsBlocked(gmpKind);
    return;
  }
  if (
    text.includes('maps.googleapis.com') ||
    (text.includes('IntersectionObserver') && text.includes('marker'))
  ) {
    ev.preventDefault();
    markGoogleMapsBlocked('auth');
  }
});

createRoot(document.getElementById('root')!).render(<App />);
