'use client';

import { useEffect, useState } from 'react';
import { consentNeedsReload, defaultConsent, denied, readConsent, setConsent } from '@/lib/analytics';
import type { Consent } from '@/lib/analytics/types';

export default function ConsentPanel() {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<Consent>(denied);
  // Only opt-in regions (EEA/UK/CH by time zone) see any cookie UI. India and the rest: no button, no popup,
  // tracking simply on (owner's decision 2026-12-07).
  const [optInRegion, setOptInRegion] = useState(false);
  useEffect(() => {
    const askRegion = !defaultConsent().marketing;
    setOptInRegion(askRegion);
    if (!askRegion) return;
    const saved = readConsent();
    setChoice(saved || defaultConsent());
    setOpen(!saved);
  }, []);

  function save(next: Consent) {
    const reload = consentNeedsReload(next);
    setConsent(next);
    setChoice(next);
    setOpen(false);
    if (reload) window.location.reload();
  }

  if (!optInRegion) return null;
  return <div data-analytics-ignore data-clarity-mask="true">
    <button type="button" onClick={() => { setChoice(readConsent() || defaultConsent()); setOpen(true); }}
      className="fixed bottom-3 left-3 z-[10000] rounded-md border border-gray-300 bg-white px-3 py-2 text-xs text-black shadow-sm"
      aria-expanded={open} aria-controls="privacy-choices">Cookie preferences</button>
    {open && <section id="privacy-choices" aria-label="Cookie preferences"
      className="fixed bottom-14 left-3 right-3 z-[10000] max-w-md rounded-xl border border-gray-300 bg-white p-5 text-sm text-black shadow-xl">
      <h2 className="text-lg font-semibold">Your privacy choices</h2>
      <p className="mt-2">We use optional analytics to improve this website and marketing cookies to measure advertising. You can accept or reject these categories here. Where opt-in is required, both stay off until you choose. <a className="underline" href="/privacy-policy">Privacy policy</a></p>
      <label className="mt-4 flex items-center gap-2"><input type="checkbox" checked={choice.analytics} onChange={e => setChoice({ ...choice, analytics: e.target.checked })} />Analytics</label>
      <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={choice.marketing} onChange={e => setChoice({ ...choice, marketing: e.target.checked })} />Marketing (Meta Pixel)</label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="rounded-md border border-black px-3 py-2" onClick={() => save(denied)}>Reject optional</button>
        <button type="button" className="rounded-md border border-black px-3 py-2" onClick={() => save({ analytics: true, marketing: true })}>Accept all</button>
        <button type="button" className="rounded-md bg-black px-3 py-2 text-white" onClick={() => save(choice)}>Save choices</button>
      </div>
    </section>}
  </div>;
}
