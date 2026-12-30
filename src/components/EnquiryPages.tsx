import { useEffect, useState } from 'react';
import { Check, Upload } from 'lucide-react';
import { ATELIER_IMAGE, type Language, type LegalPageDetail, type PublicProduct, type StorefrontBootstrap } from '../types/snehra.ts';
import { SmartImage } from './SmartImage.tsx';
import { copy, faqItems } from '../lib/i18n.ts';
import { formatInr } from '../lib/motion.ts';

interface CommonProps {
  lang: Language;
  bootstrap: StorefrontBootstrap | null;
  onNavigate: (path: string) => void;
}

export function CustomisePage({
  lang,
  bootstrap,
  products,
  preselectedSlug,
}: CommonProps & { products: PublicProduct[]; preselectedSlug?: string }) {
  const t = copy[lang];
  const matched = products.find((p) => p.slug === preselectedSlug);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [productId, setProductId] = useState<string>(matched ? String(matched.id) : '');
  const [preferredDesign, setPreferredDesign] = useState(matched ? matched.nameEn : '');
  const [material, setMaterial] = useState(matched?.purity ? `${matched.purity} Yellow Gold` : '22K Yellow Gold');
  const [color, setColor] = useState('Yellow Gold');
  const [size, setSize] = useState('');
  const [budgetInr, setBudgetInr] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState('');
  const [preferredDeliveryDate, setPreferredDeliveryDate] = useState('');
  const [preferredContactMethod, setPreferredContactMethod] = useState<'Phone' | 'WhatsApp' | 'Email' | 'In-Store'>('Phone');
  const [wantsAppointment, setWantsAppointment] = useState(false);
  const [referenceImageUrl, setReferenceImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [refNumber, setRefNumber] = useState('');
  const [consent, setConsent] = useState(false);

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/public/upload-reference', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setReferenceImageUrl(data.url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) {
      setError(t.enquiryConsent);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/public/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'CUSTOMISATION',
          productId: productId ? Number(productId) : null,
          customerName,
          customerPhone,
          customerEmail,
          preferredDesign,
          material,
          color,
          size,
          budgetInr,
          quantity,
          instructions,
          referenceImageUrl,
          preferredDeliveryDate,
          preferredBranchId: bootstrap?.branches?.[0]?.id ?? null,
          preferredContactMethod,
          wantsAppointment,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to submit enquiry.');
      setRefNumber(data.referenceNumber);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (refNumber) {
    return (
      <div className="min-h-[75vh] bg-[#FAF7F2] text-[#1A1713] pt-36 pb-24 px-6">
        <div className="max-w-xl mx-auto text-center">
          <div className="w-12 h-12 rounded-full bg-[#C6A15B]/20 text-[#846429] flex items-center justify-center mx-auto mb-5">
            <Check className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-4xl">{t.enquiryReceived}</h1>
          <p className="mt-3 text-sm text-[#5C5448]">{t.enquiryReceivedNote}</p>
          <p className="mt-6 font-mono text-2xl font-medium tracking-wider text-[#1A1713]">
            {refNumber}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] bg-[#FAF7F2] text-[#1A1713] pt-28 pb-24 px-6 lg:px-10">
      <div className="max-w-4xl mx-auto">
        <p className="text-xs tracking-[0.16em] text-[#846429]">
          {lang === 'mr' ? 'बेस्पोक अटेलियर' : 'Bespoke Atelier'}
        </p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl font-normal">
          {lang === 'mr' ? 'सानुकूलन व चौकशी' : 'Customisation & Enquiry'}
        </h1>
        <p className="mt-3 text-sm text-[#5C5448] max-w-2xl">
          {lang === 'mr'
            ? 'तुमची पसंतीची डिझाइन, माप, फिनिश किंवा संदर्भ चित्र शेअर करा. अचूक कोटेशन देण्यासाठी फक्त आवश्यक माहिती घेतली जाते.'
            : 'Share your preferred design, sizing, finish, or reference sketch. We collect only the details necessary to respond with a tailored quotation.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-10 space-y-6 border-t border-[#E4DDD0] pt-8">
          {error && (
            <div role="alert" className="p-3.5 text-xs text-[#991B1B] bg-[#FEE2E2] rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.fullName} *</span>
              <input
                required
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg focus:border-[#846429] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.phone}</span>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg focus:border-[#846429] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.email}</span>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg focus:border-[#846429] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.contactMethod}</span>
              <select
                value={preferredContactMethod}
                onChange={(e) => setPreferredContactMethod(e.target.value as 'Phone' | 'WhatsApp' | 'Email' | 'In-Store')}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg focus:border-[#846429] focus:outline-none"
              >
                <option value="Phone">{lang === 'mr' ? 'फोन' : 'Phone'}</option>
                <option value="WhatsApp">{lang === 'mr' ? 'व्हॉट्सॲप' : 'WhatsApp'}</option>
                <option value="Email">{lang === 'mr' ? 'ईमेल' : 'Email'}</option>
                <option value="In-Store">{lang === 'mr' ? 'दालनात (पुणे)' : 'In-Store (Pune)'}</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.basePiece}</span>
              <select
                value={productId}
                onChange={(e) => {
                  setProductId(e.target.value);
                  const found = products.find((p) => String(p.id) === e.target.value);
                  if (found) setPreferredDesign(found.nameEn);
                }}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg"
              >
                <option value="">{t.customFromScratch}</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {lang === 'mr' && p.nameMr ? p.nameMr : p.nameEn} ({p.sku})
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.materialPurity}</span>
              <input
                type="text"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.finishTone}</span>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder={lang === 'mr' ? 'पिवळे सोने, अँटिक मॅट इ.' : 'Yellow Gold, Antique Matte, etc.'}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.sizeLength}</span>
              <input
                type="text"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder={lang === 'mr' ? 'उदा. १६ इंच, बांगडी २.४, अंगठी १२' : 'e.g. 16 in, Bangle 2.4, Ring 12'}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.budgetOpt}</span>
              <input
                type="text"
                value={budgetInr}
                onChange={(e) => setBudgetInr(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.targetDate}</span>
              <input
                type="date"
                value={preferredDeliveryDate}
                onChange={(e) => setPreferredDeliveryDate(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#5C5448]">{t.instructions}</span>
            <textarea
              rows={4}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder={lang === 'mr' ? 'नक्षीकाम, वजन, प्रसंग किंवा बदलांबद्दल लिहा...' : 'Describe motifs, weight preference, occasion, or adjustments...'}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg focus:border-[#846429] focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#D5CCBC] rounded-lg hover:border-[#846429] cursor-pointer">
              <Upload className="w-4 h-4" />
              {uploading ? t.uploading : t.attachRef}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => handleUpload(e.target.files?.[0])}
              />
            </label>
            {referenceImageUrl && (
              <span className="text-xs text-[#846429]">{t.refAttached}</span>
            )}
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-start gap-2.5 text-xs text-[#5C5448] cursor-pointer">
              <input
                type="checkbox"
                checked={wantsAppointment}
                onChange={(e) => setWantsAppointment(e.target.checked)}
                className="mt-0.5 accent-[#846429]"
              />
              <span>{t.wantsApt}</span>
            </label>
            <label className="flex items-start gap-2.5 text-xs text-[#5C5448] cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-[#846429]"
              />
              <span>{t.enquiryConsent}</span>
            </label>
          </div>

          <div className="flex items-center gap-4 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="px-8 py-3.5 text-sm font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full hover:bg-[#332E27] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? t.submitting : t.submitEnquiry}
            </button>
            <label className="text-xs text-[#5C5448]">
              Qty:{' '}
              <input
                type="number"
                min={1}
                max={50}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 px-2 py-1 border border-[#D5CCBC] rounded text-center bg-white tabular-nums"
              />
            </label>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AppointmentPage({ lang, bootstrap }: CommonProps) {
  const t = copy[lang];
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('11:00 AM');
  const [purpose, setPurpose] = useState('Private Collection Viewing');
  const [notes, setNotes] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [refNumber, setRefNumber] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) {
      setError(t.aptConsent);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/public/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId: bootstrap?.branches?.[0]?.id ?? null,
          customerName,
          customerPhone,
          customerEmail,
          preferredDate,
          preferredTime,
          purpose,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit request.');
      setRefNumber(data.referenceNumber);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (refNumber) {
    return (
      <div className="min-h-[75vh] bg-[#FAF7F2] text-[#1A1713] pt-36 pb-24 px-6 text-center">
        <h1 className="font-serif text-4xl">{t.aptRequested}</h1>
        <p className="mt-3 text-sm text-[#5C5448]">{t.aptRefLabel}</p>
        <p className="mt-4 font-mono text-2xl font-medium">{refNumber}</p>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] bg-[#FAF7F2] text-[#1A1713] pt-28 pb-24 px-6 lg:px-10">
      <div className="max-w-3xl mx-auto">
        <p className="text-xs tracking-[0.16em] text-[#846429]">{t.footerStudio}</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl font-normal">{t.bookAppointment}</h1>
        <p className="mt-3 text-sm text-[#5C5448]">
          {lang === 'mr'
            ? 'खाजगी दागिने पाहण्यासाठी किंवा सानुकूल सल्लामसलतीसाठी वेळ निश्चित करा.'
            : 'Schedule a quiet, one-on-one viewing or bespoke design consultation. Exact studio coordinates will be shared upon confirmation.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-10 space-y-5 border-t border-[#E4DDD0] pt-8">
          {error && <div role="alert" className="p-3 text-xs text-[#991B1B] bg-[#FEE2E2] rounded-lg">{error}</div>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.fullName} *</span>
              <input required type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg" />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.phone}</span>
              <input type="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg" />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.email}</span>
              <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg" />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.purpose}</span>
              <select value={purpose} onChange={(e) => setPurpose(e.target.value)} className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg">
                <option>Private Collection Viewing</option>
                <option>Bespoke Bridal Consultation</option>
                <option>Customisation / Sizing</option>
                <option>General Enquiry</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.prefDate} *</span>
              <input required type="date" value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg" />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C5448]">{t.prefTime} *</span>
              <select value={preferredTime} onChange={(e) => setPreferredTime(e.target.value)} className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg">
                <option>11:00 AM</option>
                <option>1:00 PM</option>
                <option>3:30 PM</option>
                <option>5:30 PM</option>
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-[#5C5448]">{t.notesOpt}</span>
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg" />
          </label>
          <label className="flex items-start gap-2.5 text-xs text-[#5C5448] cursor-pointer">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#846429]" />
            <span>{t.aptConsent}</span>
          </label>
          <button disabled={submitting} type="submit" className="px-8 py-3.5 text-sm font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full hover:bg-[#332E27] cursor-pointer">
            {submitting ? t.submitting : t.reqAptBtn}
          </button>
        </form>
      </div>
    </div>
  );
}

export function AboutPage({ lang, bootstrap, onNavigate }: CommonProps) {
  const storyTitle = (lang === 'mr' ? bootstrap?.content['brand_story_title']?.mr : bootstrap?.content['brand_story_title']?.en) || copy[lang].craftsmanshipTitle;
  const storyBody = (lang === 'mr' ? bootstrap?.content['brand_story_body']?.mr : bootstrap?.content['brand_story_body']?.en) || '';
  return (
    <div className="bg-[#FAF7F2] text-[#1A1713] pt-28 pb-24 px-6 lg:px-10">
      <div className="max-w-6xl mx-auto">
        <p className="text-xs tracking-[0.16em] text-[#846429]">{lang === 'mr' ? 'स्नेहरा बद्दल' : 'About SNEHRA'}</p>
        <h1 className="mt-2 font-serif text-4xl md:text-6xl font-normal max-w-3xl leading-tight">{storyTitle}</h1>
        <div className="mt-10 aspect-[16/9] rounded-2xl overflow-hidden bg-[#ECE5D7]">
          <SmartImage src={ATELIER_IMAGE} alt="SNEHRA jewellery design atelier" containerClassName="w-full h-full" priority />
        </div>
        <div className="mt-12 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-7 text-base leading-relaxed text-[#3D372E] space-y-4">
            <p>{storyBody}</p>
            <p>
              {lang === 'mr'
                ? 'पुणे, महाराष्ट्र येथे स्थित स्नेहरा हे वजनाची प्रामाणिकता, पारदर्शक माहिती आणि कालातीत डिझाइनवर आधारित सुवर्ण दागिने घडवते. आम्ही कोणतेही अप्रमाणित दावे, बनावट अभिप्राय किंवा कृत्रिम सूट प्रदर्शित करत नाही.'
                : 'Based in Pune, Maharashtra, SNEHRA creates fine gold jewellery anchored in honesty of weight, material transparency, and enduring silhouette. We do not publish unverified claims, invented testimonials, or inflated discount pricing.'}
            </p>
          </div>
          <div className="md:col-span-5 border-t md:border-t-0 md:border-l border-[#E4DDD0] pt-6 md:pt-0 md:pl-8 space-y-5 text-sm">
            <div>
              <p className="font-medium text-[#1A1713]">{lang === 'mr' ? 'ठिकाण' : 'Location'}</p>
              <p className="text-[#5C5448] mt-1">{lang === 'mr' ? 'पुणे, महाराष्ट्र, भारत' : 'Pune, Maharashtra, India'}</p>
            </div>
            <div>
              <p className="font-medium text-[#1A1713]">{lang === 'mr' ? 'भाषा' : 'Languages'}</p>
              <p className="text-[#5C5448] mt-1">{lang === 'mr' ? 'इंग्रजी आणि मराठी' : 'English & Marathi'}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/appointments')}
              className="mt-2 px-6 py-3 text-xs font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full cursor-pointer"
            >
              {copy[lang].bookAppointment}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RatesPage({ lang, bootstrap, onNavigate }: CommonProps) {
  const t = copy[lang];
  const rates = bootstrap?.metalRates.rates ?? [];
  const rules = bootstrap?.metalRates.pricingRules ?? [];
  const [selectedPurity, setSelectedPurity] = useState<'24K' | '22K' | '18K'>('22K');
  const matchingVerified = rates.find((r) => r.metal === `GOLD_${selectedPurity}`);
  const matchingRule = rules.find((r) => r.purity === selectedPurity);
  const [customRate, setCustomRate] = useState('');
  const [weightGrams, setWeightGrams] = useState('10');
  const [makingPerGram, setMakingPerGram] = useState('');
  const [gemAddl, setGemAddl] = useState('0');
  const [gstPct, setGstPct] = useState('3');

  const activeRateNum = matchingVerified
    ? Number(matchingVerified.ratePerGramInr)
    : Number(customRate || 0);
  const activeMakingNum =
    makingPerGram !== ''
      ? Number(makingPerGram)
      : Number(matchingRule?.defaultMakingChargePerGramInr ?? 0);
  const weightNum = Math.max(0, Number(weightGrams) || 0);
  const gemNum = Math.max(0, Number(gemAddl) || 0);
  const gstNum = Math.max(0, Number(gstPct) || 0);

  const metalValue = weightNum * activeRateNum;
  const makingValue = weightNum * activeMakingNum;
  const subtotal = metalValue + makingValue + gemNum;
  const gstValue = subtotal * (gstNum / 100);
  const total = subtotal + gstValue;

  return (
    <div className="min-h-[80vh] bg-[#FAF7F2] text-[#1A1713] pt-28 pb-24 px-6 lg:px-10">
      <div className="max-w-5xl mx-auto">
        <p className="text-xs tracking-[0.16em] text-[#846429]">Pricing Transparency</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl font-normal">{t.ratesTitle}</h1>
        <p className="mt-3 text-sm text-[#5C5448] max-w-2xl">
          Reference benchmark rates are displayed strictly with their verified source and publication timestamp in IST. Benchmark rates are distinct from final retail prices, which separately list making charges, gemstones, and applicable GST.
        </p>

        <div className="mt-10 border-t border-[#E4DDD0] pt-8">
          {rates.length > 0 ? (
            <div className="divide-y divide-[#E4DDD0]">
              {rates.map((r) => (
                <div key={r.metal} className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-serif text-2xl text-[#1A1713]">{r.metal.replace('_', ' ')}</p>
                    <p className="text-xs text-[#5C5448] mt-0.5">
                      Source: {r.sourceName} · Published: {r.publishedAtIst} · {r.sourceType === 'MANUAL_OVERRIDE' ? 'Owner Verified Entry' : 'Live Feed'}
                    </p>
                  </div>
                  <p className="font-mono text-2xl font-medium tabular-nums text-[#1A1713]">
                    {formatInr(r.ratePerGramInr)} / g
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8">
              <p className="font-serif text-2xl text-[#1A1713]">Live benchmark rate feed unavailable</p>
              <p className="mt-2 text-sm text-[#5C5448] max-w-xl">
                No verified live bullion API or current daily rate entry is active right now. We never invent placeholder gold or silver prices. Request a formal quotation for verified same-day rates.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/customise')}
                className="mt-6 px-6 py-3 text-xs font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full cursor-pointer"
              >
                {t.requestQuote}
              </button>
            </div>
          )}
        </div>

        {/* Interactive Gold Price Estimator */}
        <section className="mt-12 border-t border-[#E4DDD0] pt-10">
          <h2 className="font-serif text-3xl text-[#1A1713]">{t.estimatorTitle}</h2>
          <p className="mt-2 text-xs text-[#5C5448] max-w-2xl">{t.estimatorNote}</p>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#5C5448]">{t.purity}</span>
                <select
                  value={selectedPurity}
                  onChange={(e) => {
                    setSelectedPurity(e.target.value as '24K' | '22K' | '18K');
                    setCustomRate('');
                  }}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg"
                >
                  <option value="22K">22K Gold</option>
                  <option value="18K">18K Gold</option>
                  <option value="24K">24K Gold</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#5C5448]">{t.ratePerGram}</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={matchingVerified ? matchingVerified.ratePerGramInr : customRate}
                  disabled={Boolean(matchingVerified)}
                  onChange={(e) => setCustomRate(e.target.value)}
                  placeholder="Enter verified rate"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white disabled:bg-[#F0EBE0] border border-[#D5CCBC] rounded-lg"
                />
                <span className="mt-1 block text-[11px] text-[#846429]">
                  {matchingVerified ? t.usingVerifiedRate : t.userEnteredRate}
                </span>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#5C5448]">{t.netWeight}</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={weightGrams}
                  onChange={(e) => setWeightGrams(e.target.value)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D5CCBC] rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#5C5448]">{t.makingPerGram}</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={makingPerGram}
                  onChange={(e) => setMakingPerGram(e.target.value)}
                  placeholder={matchingRule?.defaultMakingChargePerGramInr ?? '0'}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D5CCBC] rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#5C5448]">{t.gemAddl}</span>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={gemAddl}
                  onChange={(e) => setGemAddl(e.target.value)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D5CCBC] rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#5C5448]">{t.gstPct}</span>
                <input
                  type="number"
                  min={0}
                  max={28}
                  step="0.1"
                  value={gstPct}
                  onChange={(e) => setGstPct(e.target.value)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D5CCBC] rounded-lg"
                />
              </label>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E4DDD0] rounded-xl p-6 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#5C5448]">{t.metalValue}</span>
                <span className="font-mono tabular-nums">{formatInr(metalValue) || '₹0'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5C5448]">{t.makingValue}</span>
                <span className="font-mono tabular-nums">{formatInr(makingValue) || '₹0'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5C5448]">{t.gemAddl}</span>
                <span className="font-mono tabular-nums">{formatInr(gemNum) || '₹0'}</span>
              </div>
              <div className="flex justify-between border-t border-[#ECE5D7] pt-3">
                <span className="text-[#5C5448]">{t.gstAmount} ({gstNum}%)</span>
                <span className="font-mono tabular-nums">{formatInr(gstValue) || '₹0'}</span>
              </div>
              <div className="flex justify-between border-t border-[#D5CCBC] pt-3 text-base font-semibold">
                <span>{t.estimatedTotal}</span>
                <span className="font-mono tabular-nums">{formatInr(total) || '₹0'}</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/customise')}
                className="w-full mt-3 py-2.5 text-xs font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full cursor-pointer"
              >
                {t.requestQuote}
              </button>
            </div>
          </div>
        </section>

        {rules.length > 0 && (
          <div className="mt-12 border-t border-[#E4DDD0] pt-8">
            <h2 className="font-serif text-3xl mb-4">Indicative Pricing Structure</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#D5CCBC] text-xs text-[#5C5448]">
                  <tr>
                    <th className="py-3 pr-4">{t.purity}</th>
                    <th className="py-3 pr-4 text-right">{t.gstPct}</th>
                    <th className="py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE5D7]">
                  {rules.map((r) => (
                    <tr key={r.purity}>
                      <td className="py-3 pr-4 font-mono">{r.purity}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.defaultGstPercent}%</td>
                      <td className="py-3 text-[#5C5448]">{r.formulaNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function StoresPage({ lang, bootstrap, onNavigate }: CommonProps) {
  const branches = bootstrap?.branches ?? [];
  return (
    <div className="min-h-[75vh] bg-[#FAF7F2] text-[#1A1713] pt-28 pb-24 px-6 lg:px-10">
      <div className="max-w-5xl mx-auto">
        <p className="text-xs tracking-[0.16em] text-[#846429]">{copy[lang].footerStudio}</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl font-normal">{copy[lang].storesTitle}</h1>
        <div className="mt-10 divide-y divide-[#E4DDD0] border-t border-[#E4DDD0]">
          {branches.map((b) => (
            <div key={b.id} className="py-8 grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-5">
                <h2 className="font-serif text-3xl text-[#1A1713]">{b.name}</h2>
                <p className="text-xs text-[#846429] mt-1">{b.city}, {b.state}</p>
              </div>
              <div className="md:col-span-7 space-y-2 text-sm text-[#5C5448]">
                <p>{b.address}</p>
                <p>{lang === 'mr' ? 'वेळ:' : 'Hours:'} {b.hours}</p>
                {b.phone && <p>{copy[lang].phone}: {b.phone}</p>}
                {b.email && <p>{copy[lang].email}: {b.email}</p>}
                <button
                  type="button"
                  onClick={() => onNavigate('/appointments')}
                  className="mt-3 inline-block px-5 py-2.5 text-xs font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full cursor-pointer"
                >
                  {copy[lang].bookAppointment}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ContactPage({ lang, bootstrap }: CommonProps) {
  const t = copy[lang];
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [ref, setRef] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) {
      setError(t.contactConsent);
      return;
    }
    setError('');
    const res = await fetch('/api/public/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'CONTACT',
        customerName: name,
        customerPhone: phone,
        customerEmail: email,
        instructions: message,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not send message.');
      return;
    }
    setRef(data.referenceNumber);
  };

  const addrText = (lang === 'mr' ? bootstrap?.content['contact_address']?.mr : bootstrap?.content['contact_address']?.en) || (lang === 'mr' ? 'पुणे, महाराष्ट्र, भारत' : 'Pune, Maharashtra, India');
  const phoneText = (lang === 'mr' ? bootstrap?.content['contact_phone']?.mr : bootstrap?.content['contact_phone']?.en) || (lang === 'mr' ? 'लवकरच अद्ययावत केले जाईल' : 'To be updated');
  const emailText = (lang === 'mr' ? bootstrap?.content['contact_email']?.mr : bootstrap?.content['contact_email']?.en) || (lang === 'mr' ? 'लवकरच अद्ययावत केले जाईल' : 'To be updated');
  const hoursText = (lang === 'mr' ? bootstrap?.content['business_hours']?.mr : bootstrap?.content['business_hours']?.en) || (lang === 'mr' ? 'लवकरच जाहीर केले जाईल' : 'To be announced');

  return (
    <div className="min-h-[80vh] bg-[#FAF7F2] text-[#1A1713] pt-28 pb-24 px-6 lg:px-10">
      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-12">
        <div className="md:col-span-5">
          <p className="text-xs tracking-[0.16em] text-[#846429]">{t.footerStudio}</p>
          <h1 className="mt-2 font-serif text-4xl md:text-5xl font-normal">{t.contactTitle}</h1>
          <div className="mt-6 space-y-3 text-sm text-[#5C5448]">
            <p><strong className="text-[#1A1713]">{lang === 'mr' ? 'ठिकाण:' : 'Location:'}</strong> {addrText}</p>
            <p><strong className="text-[#1A1713]">{t.phone}:</strong> {phoneText}</p>
            <p><strong className="text-[#1A1713]">{t.email}:</strong> {emailText}</p>
            <p><strong className="text-[#1A1713]">{lang === 'mr' ? 'वेळ:' : 'Hours:'}</strong> {hoursText}</p>
          </div>
        </div>
        <div className="md:col-span-7">
          {ref ? (
            <div className="py-10">
              <p className="font-serif text-3xl">{t.msgReceived}</p>
              <p className="mt-2 text-sm text-[#5C5448]">{t.refNumber}: <span className="font-mono text-[#1A1713]">{ref}</span></p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              {error && <div role="alert" className="p-3 text-xs bg-[#FEE2E2] text-[#991B1B] rounded-lg">{error}</div>}
              <input required type="text" placeholder={`${t.fullName} *`} value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg" />
              <input type="tel" placeholder={t.phone} value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg" />
              <input type="email" placeholder={t.email} value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg" />
              <textarea required rows={4} placeholder={lang === 'mr' ? 'आम्ही तुम्हाला कशी मदत करू शकतो?' : 'How may we help you?'} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5CCBC] rounded-lg" />
              <label className="flex items-start gap-2 text-xs text-[#5C5448] cursor-pointer">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#846429]" />
                <span>{t.contactConsent}</span>
              </label>
              <button type="submit" className="px-7 py-3 text-sm font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full cursor-pointer">
                {t.sendMessage}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function FaqPage({ lang }: { lang: Language }) {
  return (
    <div className="min-h-[75vh] bg-[#FAF7F2] text-[#1A1713] pt-28 pb-24 px-6 lg:px-10">
      <div className="max-w-3xl mx-auto">
        <p className="text-xs tracking-[0.16em] text-[#846429]">Help</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl font-normal mb-10">{copy[lang].faqTitle}</h1>
        <div className="divide-y divide-[#E4DDD0] border-t border-[#E4DDD0]">
          {faqItems.map((item) => (
            <div key={item.qEn} className="py-6">
              <h2 className="font-medium text-base text-[#1A1713]">{lang === 'mr' ? item.qMr : item.qEn}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5C5448]">{lang === 'mr' ? item.aMr : item.aEn}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LegalPage({ slug, lang }: { slug: string; lang: Language }) {
  const [page, setPage] = useState<LegalPageDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/public/legal/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setPage(d?.page ?? null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-[75vh] bg-[#FAF7F2] pt-36 text-center text-sm text-[#5C5448]">
        {lang === 'mr' ? 'धोरण लोड होत आहे...' : 'Loading policy...'}
      </div>
    );
  }
  if (!page) {
    return (
      <div className="min-h-[75vh] bg-[#FAF7F2] text-[#1A1713] pt-36 text-center font-serif text-3xl">
        {lang === 'mr' ? 'धोरण आढळले नाही' : 'Policy not found'}
      </div>
    );
  }

  return (
    <div className="min-h-[75vh] bg-[#FAF7F2] text-[#1A1713] pt-28 pb-24 px-6 lg:px-10">
      <div className="max-w-3xl mx-auto">
        <p className="text-xs tracking-[0.16em] text-[#846429]">{copy[lang].footerPolicies}</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl font-normal">
          {lang === 'mr' && page.titleMr ? page.titleMr : page.titleEn}
        </h1>
        {page.requiresReview && (
          <p className="mt-4 text-xs text-[#92400E] bg-[#FEF3C7] px-4 py-2.5 rounded-lg">
            {lang === 'mr'
              ? 'मसुदा सूचना: व्यावसायिक लाँचपूर्वी पात्र वकील आणि सनदी लेखापाल (CA) यांच्याकडून तपासणी आणि मंजुरी आवश्यक आहे.'
              : 'Draft notice: Flagged for review and approval by a qualified Indian lawyer and chartered accountant before commercial launch.'}
          </p>
        )}
        <div className="mt-8 border-t border-[#E4DDD0] pt-8 whitespace-pre-line text-sm leading-relaxed text-[#3D372E]">
          {lang === 'mr' && page.bodyMr ? page.bodyMr : page.bodyEn}
        </div>
      </div>
    </div>
  );
}

export function NotFoundPage({ lang, onNavigate }: { lang: Language; onNavigate: (path: string) => void }) {
  const t = copy[lang];
  return (
    <div className="min-h-[75vh] bg-[#FAF7F2] text-[#1A1713] pt-36 pb-24 px-6 text-center">
      <p className="font-mono text-xs text-[#846429]">404</p>
      <h1 className="mt-2 font-serif text-5xl font-normal">{t.notFoundTitle}</h1>
      <p className="mt-3 text-sm text-[#5C5448] max-w-md mx-auto">{t.notFoundBody}</p>
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="mt-7 px-7 py-3 text-sm font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full cursor-pointer"
      >
        {t.backHome}
      </button>
    </div>
  );
}
