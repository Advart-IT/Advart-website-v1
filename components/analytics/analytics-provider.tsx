'use client';
import { Suspense, useEffect } from 'react';
import { CONSENT_KEY, defaultConsent, protectNavigation, readConsent, setConsent } from '@/lib/analytics';
import { config } from '@/lib/analytics/config';
import PageViewTracker from './page-view-tracker';
import ConsentPanel from './consent-panel';

export default function AnalyticsProvider() {
  useEffect(() => {
    if (!config.enabled) return;
    const restore = protectNavigation();
    // Restore explicit choices first; otherwise retain the regional defaults.
    setConsent(readConsent() || defaultConsent(), false);
    const sync = (e: StorageEvent) => {
      if (e.key === CONSENT_KEY || e.key === null) {
        setConsent(readConsent() || defaultConsent(), false);
      }
    };
    window.addEventListener('storage', sync);
    return () => { restore(); window.removeEventListener('storage', sync); };
  }, []);

  if (!config.enabled) return null;
  return <><ConsentPanel /><Suspense fallback={null}><PageViewTracker /></Suspense></>;
}
