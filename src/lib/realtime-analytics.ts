export type AnalyticsEventType =
  | 'page_view'
  | 'heartbeat'
  | 'restaurant_view'
  | 'search'
  | 'add_to_cart'
  | 'order_placed';

export type AnalyticsDeviceType = 'mobile' | 'desktop';

export interface AnalyticsTrackInput {
  sessionId: string;
  eventType: AnalyticsEventType;
  path: string;
  label?: string;
  device: AnalyticsDeviceType;
  referrer?: string;
}

export interface AnalyticsActiveSession {
  sessionId: string;
  path: string;
  label: string;
  device: AnalyticsDeviceType;
  lastSeenAt: number;
  firstSeenAt: number;
}

export interface AnalyticsEventRecord {
  id: string;
  sessionId: string;
  eventType: Exclude<AnalyticsEventType, 'heartbeat'>;
  path: string;
  label: string;
  device: AnalyticsDeviceType;
  referrer: string;
  timestamp: number;
}

export interface RealtimeAnalyticsStore {
  startedAt: number;
  sessions: Map<string, AnalyticsActiveSession>;
  recentEvents: AnalyticsEventRecord[];
  minuteBuckets: Map<number, { views: number; events: number }>;
  seq: number;
  totalViewsSinceBoot: number;
  totalEventsSinceBoot: number;
}

export interface RealtimeDbMetrics {
  todayOrders: number;
  todayRevenue: number;
  activeDeliveries: number;
  totalRestaurants: number;
  totalShops: number;
  totalUsers: number;
}

export interface RealtimeAnalyticsSnapshot {
  serverTime: string;
  uptimeSeconds: number;
  windowMinutes: number;
  activeSessionTtlSeconds: number;
  activeVisitors: number;
  viewsLast15Min: number;
  eventsLast15Min: number;
  totalViewsSinceBoot: number;
  totalEventsSinceBoot: number;
  deviceBreakdown: {
    mobile: number;
    desktop: number;
    mobilePercent: number;
    desktopPercent: number;
  };
  eventCounts: {
    page_view: number;
    restaurant_view: number;
    search: number;
    add_to_cart: number;
    order_placed: number;
  };
  minuteSeries: Array<{
    minuteKey: number;
    label: string;
    views: number;
    events: number;
  }>;
  topPages: Array<{
    path: string;
    label: string;
    activeNow: number;
    views15m: number;
  }>;
  recentEvents: Array<{
    id: string;
    eventType: Exclude<AnalyticsEventType, 'heartbeat'>;
    path: string;
    label: string;
    device: AnalyticsDeviceType;
    referrer: string;
    timestamp: string;
  }>;
  dbMetrics: RealtimeDbMetrics;
}

export const ACTIVE_SESSION_TTL_MS = 120_000;
export const WINDOW_MINUTES = 15;
export const MAX_RECENT_EVENTS = 300;
export const MAX_ACTIVE_SESSIONS = 5000;

const VALID_EVENT_TYPES = new Set<AnalyticsEventType>([
  'page_view',
  'heartbeat',
  'restaurant_view',
  'search',
  'add_to_cart',
  'order_placed',
]);

export function createRealtimeAnalyticsStore(nowMs: number = Date.now()): RealtimeAnalyticsStore {
  return {
    startedAt: nowMs,
    sessions: new Map(),
    recentEvents: [],
    minuteBuckets: new Map(),
    seq: 0,
    totalViewsSinceBoot: 0,
    totalEventsSinceBoot: 0,
  };
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, maxLen);
}

export function sanitizeAnalyticsPath(raw: unknown): string {
  const cleaned = clampString(raw, 120);
  if (!cleaned) return '/';
  // Strip any query string tokens or hash fragments to keep paths clean & safe
  const noHash = cleaned.split('#')[0] || '/';
  const noQuery = noHash.split('?')[0] || '/';
  return noQuery.startsWith('/') ? noQuery : `/${noQuery}`;
}

export function sanitizeAnalyticsReferrer(raw: unknown): string {
  const cleaned = clampString(raw, 120);
  if (!cleaned) return 'direct';
  try {
    const parsed = new URL(cleaned);
    return parsed.hostname.replace(/^www\./i, '').slice(0, 64) || 'direct';
  } catch {
    return cleaned.slice(0, 64) || 'direct';
  }
}

export function sanitizeAnalyticsInput(raw: unknown): AnalyticsTrackInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const sessionId = clampString(obj.sessionId, 80);
  if (sessionId.length < 6) return null;

  const eventTypeRaw = clampString(obj.eventType, 32) as AnalyticsEventType;
  if (!VALID_EVENT_TYPES.has(eventTypeRaw)) return null;

  const device: AnalyticsDeviceType = obj.device === 'mobile' ? 'mobile' : 'desktop';
  const path = sanitizeAnalyticsPath(obj.path);
  const label = clampString(obj.label, 80);
  const referrer = sanitizeAnalyticsReferrer(obj.referrer);

  return {
    sessionId,
    eventType: eventTypeRaw,
    path,
    label,
    device,
    referrer,
  };
}

function pruneAnalyticsStore(store: RealtimeAnalyticsStore, nowMs: number): void {
  const sessionCutoff = nowMs - ACTIVE_SESSION_TTL_MS;
  for (const [sid, session] of store.sessions.entries()) {
    if (session.lastSeenAt < sessionCutoff) {
      store.sessions.delete(sid);
    }
  }
  if (store.sessions.size > MAX_ACTIVE_SESSIONS) {
    const excess = store.sessions.size - MAX_ACTIVE_SESSIONS;
    let removed = 0;
    for (const sid of store.sessions.keys()) {
      store.sessions.delete(sid);
      removed += 1;
      if (removed >= excess) break;
    }
  }

  const bucketCutoff = Math.floor(nowMs / 60_000) - (WINDOW_MINUTES + 2);
  for (const key of store.minuteBuckets.keys()) {
    if (key < bucketCutoff) {
      store.minuteBuckets.delete(key);
    }
  }

  const eventCutoff = nowMs - WINDOW_MINUTES * 60_000;
  if (store.recentEvents.length > 0) {
    store.recentEvents = store.recentEvents.filter((ev) => ev.timestamp >= eventCutoff);
  }
  if (store.recentEvents.length > MAX_RECENT_EVENTS) {
    store.recentEvents = store.recentEvents.slice(store.recentEvents.length - MAX_RECENT_EVENTS);
  }
}

export function recordAnalyticsEvent(
  store: RealtimeAnalyticsStore,
  input: AnalyticsTrackInput,
  nowMs: number = Date.now()
): void {
  const existing = store.sessions.get(input.sessionId);
  store.sessions.set(input.sessionId, {
    sessionId: input.sessionId,
    path: input.path || existing?.path || '/',
    label: input.label || existing?.label || '',
    device: input.device,
    firstSeenAt: existing?.firstSeenAt ?? nowMs,
    lastSeenAt: nowMs,
  });

  if (input.eventType !== 'heartbeat') {
    const isView = input.eventType === 'page_view' || input.eventType === 'restaurant_view';
    const minuteKey = Math.floor(nowMs / 60_000);
    const bucket = store.minuteBuckets.get(minuteKey) || { views: 0, events: 0 };
    if (isView) {
      bucket.views += 1;
      store.totalViewsSinceBoot += 1;
    }
    bucket.events += 1;
    store.totalEventsSinceBoot += 1;
    store.minuteBuckets.set(minuteKey, bucket);

    store.seq += 1;
    store.recentEvents.push({
      id: `evt_${nowMs}_${store.seq}`,
      sessionId: input.sessionId,
      eventType: input.eventType,
      path: input.path,
      label: input.label || '',
      device: input.device,
      referrer: input.referrer || 'direct',
      timestamp: nowMs,
    });
  }

  if (store.sessions.size > 2000 || store.recentEvents.length > MAX_RECENT_EVENTS) {
    pruneAnalyticsStore(store, nowMs);
  }
}

function formatMinuteLabel(minuteKey: number): string {
  const d = new Date(minuteKey * 60_000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getRealtimeAnalyticsSnapshot(
  store: RealtimeAnalyticsStore,
  dbMetrics: RealtimeDbMetrics,
  nowMs: number = Date.now()
): RealtimeAnalyticsSnapshot {
  pruneAnalyticsStore(store, nowMs);

  let mobile = 0;
  let desktop = 0;
  const pageStats = new Map<string, { label: string; activeNow: number; views15m: number }>();

  for (const session of store.sessions.values()) {
    if (session.device === 'mobile') mobile += 1;
    else desktop += 1;

    const current = pageStats.get(session.path) || {
      label: session.label,
      activeNow: 0,
      views15m: 0,
    };
    current.activeNow += 1;
    if (!current.label && session.label) current.label = session.label;
    pageStats.set(session.path, current);
  }

  const eventCounts = {
    page_view: 0,
    restaurant_view: 0,
    search: 0,
    add_to_cart: 0,
    order_placed: 0,
  };

  for (const ev of store.recentEvents) {
    eventCounts[ev.eventType] += 1;
    if (ev.eventType === 'page_view' || ev.eventType === 'restaurant_view') {
      const current = pageStats.get(ev.path) || {
        label: ev.label,
        activeNow: 0,
        views15m: 0,
      };
      current.views15m += 1;
      if (!current.label && ev.label) current.label = ev.label;
      pageStats.set(ev.path, current);
    }
  }

  const currentMinuteKey = Math.floor(nowMs / 60_000);
  const minuteSeries: RealtimeAnalyticsSnapshot['minuteSeries'] = [];
  let viewsLast15Min = 0;
  let eventsLast15Min = 0;

  for (let i = WINDOW_MINUTES - 1; i >= 0; i -= 1) {
    const key = currentMinuteKey - i;
    const bucket = store.minuteBuckets.get(key) || { views: 0, events: 0 };
    viewsLast15Min += bucket.views;
    eventsLast15Min += bucket.events;
    minuteSeries.push({
      minuteKey: key,
      label: formatMinuteLabel(key),
      views: bucket.views,
      events: bucket.events,
    });
  }

  const activeVisitors = mobile + desktop;
  const mobilePercent = activeVisitors > 0 ? Math.round((mobile / activeVisitors) * 100) : 0;
  const desktopPercent = activeVisitors > 0 ? 100 - mobilePercent : 0;

  const topPages = Array.from(pageStats.entries())
    .map(([path, info]) => ({
      path,
      label: info.label || path,
      activeNow: info.activeNow,
      views15m: info.views15m,
    }))
    .sort((a, b) => b.activeNow - a.activeNow || b.views15m - a.views15m)
    .slice(0, 6);

  const recentEvents = store.recentEvents
    .slice(-25)
    .reverse()
    .map((ev) => ({
      id: ev.id,
      eventType: ev.eventType,
      path: ev.path,
      label: ev.label,
      device: ev.device,
      referrer: ev.referrer,
      timestamp: new Date(ev.timestamp).toISOString(),
    }));

  return {
    serverTime: new Date(nowMs).toISOString(),
    uptimeSeconds: Math.max(0, Math.floor((nowMs - store.startedAt) / 1000)),
    windowMinutes: WINDOW_MINUTES,
    activeSessionTtlSeconds: Math.floor(ACTIVE_SESSION_TTL_MS / 1000),
    activeVisitors,
    viewsLast15Min,
    eventsLast15Min,
    totalViewsSinceBoot: store.totalViewsSinceBoot,
    totalEventsSinceBoot: store.totalEventsSinceBoot,
    deviceBreakdown: {
      mobile,
      desktop,
      mobilePercent,
      desktopPercent,
    },
    eventCounts,
    minuteSeries,
    topPages,
    recentEvents,
    dbMetrics,
  };
}
