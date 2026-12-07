'use client';
import { Suspense, useEffect } from 'react';
import { CONSENT_KEY, defaultConsent, protectNavigation, readConsent, setConsent } from '@/lib/analytics';
import { config } from '@/lib/analytics/config';
import PageViewTracker from './page-view-tracker';

export default function AnalyticsProvider() {
  useEffect(() => {
    if (!config.enabled) return;
    const restore = protectNavigation();
    // No banner: without a saved choice, defaultConsent() decides (was "denied", which blocked every tracker).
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
  return <Suspense fallback={null}><PageViewTracker /></Suspense>;
}
