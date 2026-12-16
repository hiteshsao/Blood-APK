import { useEffect, useRef } from 'react';

/** How often open pages ask the server for fresh data (ms). */
export const LIVE_REFRESH_MS = 10000;

/**
 * Calls `refresh` every few seconds while the tab is visible, and right away
 * when the user comes back to the tab, so lists and counts stay live.
 */
export default function useLiveRefresh(refresh, { enabled = true, intervalMs = LIVE_REFRESH_MS } = {}) {
  const latest = useRef(refresh);
  latest.current = refresh;

  useEffect(() => {
    if (!enabled) return undefined;
    const run = () => {
      if (document.visibilityState === 'visible') latest.current();
    };
    const timer = setInterval(run, intervalMs);
    document.addEventListener('visibilitychange', run);
    window.addEventListener('focus', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
      window.removeEventListener('focus', run);
    };
  }, [enabled, intervalMs]);
}
