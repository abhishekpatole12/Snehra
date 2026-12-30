import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE_APPLE } from '../lib/motion.ts';
import { copy } from '../lib/i18n.ts';
import type { Language } from '../types/snehra.ts';

export interface ConsentState {
  necessary: true;
  analytics: boolean;
  embeds: boolean;
  decided: boolean;
}

const STORAGE_KEY = 'snehra_consent_v1';
const SESSION_KEY = 'snehra_consent_sid';

export function getStoredConsent(): ConsentState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ConsentState;
  } catch {
    return null;
  }
}

export function saveConsentRecord(nextAnalytics: boolean, nextEmbeds: boolean): ConsentState {
  const payload: ConsentState = {
    necessary: true,
    analytics: nextAnalytics,
    embeds: nextEmbeds,
    decided: true,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID() : `sid-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(SESSION_KEY, id);
    }
    fetch('/api/public/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: id,
        analytics: nextAnalytics,
        embeds: nextEmbeds,
      }),
    }).catch(() => {});
  } catch {
    // Ignore storage errors
  }
  return payload;
}

interface CookieConsentProps {
  lang: Language;
  forceOpen: boolean;
  onClose: () => void;
  onConsentChange: (consent: ConsentState) => void;
  onNavigateLegal: () => void;
}

export function CookieConsent({
  lang,
  forceOpen,
  onClose,
  onConsentChange,
  onNavigateLegal,
}: CookieConsentProps) {
  const t = copy[lang];
  const [visible, setVisible] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [embeds, setEmbeds] = useState(false);

  useEffect(() => {
    const existing = getStoredConsent();
    if (forceOpen) {
      setAnalytics(existing?.analytics ?? false);
      setEmbeds(existing?.embeds ?? false);
      setCustomize(true);
      setVisible(true);
      return;
    }
    if (!existing) {
      const timer = window.setTimeout(() => setVisible(true), 2200);
      return () => window.clearTimeout(timer);
    }
  }, [forceOpen]);

  const save = (nextAnalytics: boolean, nextEmbeds: boolean) => {
    const saved = saveConsentRecord(nextAnalytics, nextEmbeds);
    onConsentChange(saved);
    setVisible(false);
    setCustomize(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-label={t.cookieTitle}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.35, ease: EASE_APPLE }}
          className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:max-w-md z-50 bg-[#151310]/95 backdrop-blur-md border border-[#2F2A22] rounded-xl p-5 text-[#F5F1E8] shadow-2xl"
        >
          <p className="font-serif text-xl text-[#F5F1E8]">{t.cookieTitle}</p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#B9B0A0]">
            {t.cookieDesc}{' '}
            <button
              type="button"
              onClick={onNavigateLegal}
              className="underline text-[#C6A15B] hover:text-[#DCC082] cursor-pointer"
            >
              {t.readCookiePolicy}
            </button>
          </p>

          {customize && (
            <div className="mt-4 space-y-2.5 border-t border-[#27231D] pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#E6E0D3]">{t.essentialStorage}</span>
                <span className="text-[#AFA696]">{t.alwaysOn}</span>
              </div>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-[#E6E0D3]">{t.optAnalytics}</span>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="accent-[#C6A15B] w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-[#E6E0D3]">{t.optEmbeds}</span>
                <input
                  type="checkbox"
                  checked={embeds}
                  onChange={(e) => setEmbeds(e.target.checked)}
                  className="accent-[#C6A15B] w-4 h-4"
                />
              </label>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => save(false, false)}
              className="flex-1 min-w-[110px] px-3 py-2 text-xs font-medium border border-[#3E372D] rounded-lg text-[#F5F1E8] hover:border-[#C6A15B] transition-colors cursor-pointer"
            >
              {t.rejectOptional}
            </button>
            <button
              type="button"
              onClick={() => save(true, true)}
              className="flex-1 min-w-[110px] px-3 py-2 text-xs font-medium bg-[#C6A15B] text-[#0C0B09] rounded-lg hover:bg-[#DCC082] transition-colors cursor-pointer"
            >
              {t.acceptAll}
            </button>
          </div>

          <div className="mt-2.5 flex justify-between text-[11px] text-[#AFA696]">
            {customize ? (
              <button
                type="button"
                onClick={() => save(analytics, embeds)}
                className="underline hover:text-[#F5F1E8] cursor-pointer"
              >
                {t.saveChoices}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCustomize(true)}
                className="underline hover:text-[#F5F1E8] cursor-pointer"
              >
                {t.managePrefs}
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
