import { useState } from 'react';
import { Check, Search } from 'lucide-react';
import { copy } from '../lib/i18n.ts';
import type { Language } from '../types/snehra.ts';

interface TrackResult {
  kind: 'ENQUIRY' | 'APPOINTMENT';
  referenceNumber: string;
  status: string;
  type?: string;
  preferredDesign?: string;
  material?: string;
  preferredDeliveryDate?: string;
  purpose?: string;
  preferredDate?: string;
  preferredTime?: string;
  updatedAt: string;
}

const ENQUIRY_STEPS = [
  'NEW',
  'UNDER_REVIEW',
  'QUOTATION_PREPARED',
  'CUSTOMER_CONFIRMATION',
  'IN_PROGRESS',
  'COMPLETED',
];

const APT_STEPS = ['NEW', 'CONFIRMED', 'COMPLETED'];

export function TrackStatusPage({ lang }: { lang: Language }) {
  const t = copy[lang];
  const [referenceNumber, setReferenceNumber] = useState('');
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TrackResult | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch('/api/public/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referenceNumber: referenceNumber.trim(), contact: contact.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Record not found.');
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to check status.');
    } finally {
      setLoading(false);
    }
  };

  const steps = result?.kind === 'APPOINTMENT' ? APT_STEPS : ENQUIRY_STEPS;
  const activeIndex = result ? steps.indexOf(result.status) : -1;

  return (
    <div className="min-h-[80vh] bg-[#FAF7F2] text-[#1A1713] pt-28 pb-24 px-6 lg:px-10">
      <div className="max-w-3xl mx-auto">
        <p className="text-xs tracking-[0.16em] text-[#846429]">SNEHRA</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl font-normal">{t.trackTitle}</h1>
        <p className="mt-3 text-sm text-[#5C5448] max-w-xl">{t.trackSubtitle}</p>

        <form onSubmit={handleTrack} className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#E4DDD0] pt-8">
          <label className="block">
            <span className="text-xs font-medium text-[#5C5448]">{t.refNumber} *</span>
            <input
              required
              type="text"
              placeholder="SNR-ENQ-... / SNR-APT-..."
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D5CCBC] rounded-lg focus:border-[#846429] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#5C5448]">{t.matchingContact} *</span>
            <input
              required
              type="text"
              placeholder={lang === 'mr' ? 'फोन किंवा ईमेल' : 'Phone or email used on request'}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg focus:border-[#846429] focus:outline-none"
            />
          </label>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-7 py-3 text-sm font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full hover:bg-[#332E27] disabled:opacity-60 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              {loading ? t.checking : t.checkStatus}
            </button>
          </div>
        </form>

        {error && (
          <div role="alert" className="mt-6 p-4 text-xs text-[#991B1B] bg-[#FEE2E2] rounded-lg">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-10 border-t border-[#E4DDD0] pt-8 space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="font-mono text-xs text-[#846429]">{result.referenceNumber}</p>
                <h2 className="mt-1 font-serif text-3xl text-[#1A1713]">
                  {result.kind === 'APPOINTMENT' ? result.purpose : (result.preferredDesign || result.type)}
                </h2>
              </div>
              <span className="text-sm font-medium text-[#1A1713]">{result.status.replace(/_/g, ' ')}</span>
            </div>

            {result.status === 'CANCELLED' ? (
              <p className="text-sm text-[#991B1B]">This request has been marked as cancelled.</p>
            ) : (
              <ol className="space-y-3 border-t border-[#ECE5D7] pt-5">
                {steps.map((step, idx) => {
                  const done = activeIndex >= idx;
                  return (
                    <li key={step} className="flex items-center gap-3 text-sm">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0 ${
                          done ? 'bg-[#C6A15B] text-[#0C0B09]' : 'border border-[#CFC6B6] text-[#8E8577]'
                        }`}
                      >
                        {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                      </span>
                      <span className={done ? 'text-[#1A1713] font-medium' : 'text-[#7D7466]'}>
                        {step.replace(/_/g, ' ')}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            <div className="text-xs text-[#5C5448] space-y-1 pt-2 border-t border-[#ECE5D7]">
              {result.preferredDate && <p>{t.prefDate}: {result.preferredDate} · {result.preferredTime}</p>}
              {result.material && <p>{t.material}: {result.material}</p>}
              <p>Last updated: {new Date(result.updatedAt).toLocaleString()}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
