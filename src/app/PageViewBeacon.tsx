import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ENV } from '@/shared/constants/env';
import { getAccessToken } from '@/shared/services/authSession';

const FLUSH_MS = 15_000;
const MAX_BATCH = 20;
const SESSION_KEY = 'pv-sid';

interface PendingView {
  path: string;
  at: string;
}

const queue: PendingView[] = [];

/**
 * Route template for analytics: ids, UUIDs, long tokens and emails become `:id`, and the query
 * string and hash are dropped, so no personal data leaves the browser. The server normalizes again.
 */
function toRouteTemplate(pathname: string): string {
  const segments = pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      const s = decodeURIComponent(segment);
      if (/^\d+$/.test(s)) return ':id';
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return ':id';
      if (s.includes('@')) return ':id';
      if (/^[A-Za-z0-9_-]{21,}$/.test(s)) return ':id';
      return s.toLowerCase();
    });
  return `/${segments.join('/')}`.slice(0, 200);
}

/** Anonymous per-tab id so unique visitors can be counted without identifying anyone. */
function sessionId(): string {
  try {
    let sid = sessionStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return 'anonymous';
  }
}

function flush(): void {
  if (queue.length === 0 || !ENV.API_BASE_URL) return;
  const views = queue.splice(0, MAX_BATCH);
  const token = getAccessToken();
  void fetch(`${ENV.API_BASE_URL}/telemetry/pageviews`, {
    method: 'POST',
    keepalive: true,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ views, sid: sessionId() }),
  }).catch(() => {
    // Analytics must never affect the app: a failed batch is dropped.
  });
}

/** Records one page view per route change and sends them in small batches. Renders nothing. */
export function PageViewBeacon() {
  const { pathname } = useLocation();

  useEffect(() => {
    queue.push({ path: toRouteTemplate(pathname), at: new Date().toISOString() });
    if (queue.length >= MAX_BATCH) flush();
  }, [pathname]);

  useEffect(() => {
    const timer = window.setInterval(flush, FLUSH_MS);
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  return null;
}

export default PageViewBeacon;
