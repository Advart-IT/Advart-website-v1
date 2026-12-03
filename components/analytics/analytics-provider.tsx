'use client';
import { Suspense, useEffect } from 'react';
import { CONSENT_KEY, denied, protectNavigation, readConsent, setConsent } from '@/lib/analytics';
import { config } from '@/lib/analytics/config';
import PageViewTracker from './page-view-tracker';

export default function AnalyticsProvider() {
  useEffect(() => {
    if (!config.enabled) return;
    const restore = protectNavigation();
    setConsent(readConsent() || denied, false);
    const sync = (e: StorageEvent) => {
      if (e.key === CONSENT_KEY || e.key === null) {
        setConsent(readConsent() || denied, false);
      }
    };
    window.addEventListener('storage', sync);
    return () => { restore(); window.removeEventListener('storage', sync); };
  }, []);

  if (!config.enabled) return null;
  return <Suspense fallback={null}><PageViewTracker /></Suspense>;
}
