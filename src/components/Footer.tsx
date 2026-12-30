import { BrandMark } from './BrandMark.tsx';
import { copy } from '../lib/i18n.ts';
import type { Language, StorefrontBootstrap } from '../types/snehra.ts';

interface FooterProps {
  lang: Language;
  bootstrap: StorefrontBootstrap | null;
  wishlistCount: number;
  onToggleLang: () => void;
  onNavigate: (path: string) => void;
  onReplayIntro: () => void;
  onOpenCookieSettings: () => void;
}

export function Footer({
  lang,
  bootstrap,
  wishlistCount,
  onToggleLang,
  onNavigate,
  onReplayIntro,
  onOpenCookieSettings,
}: FooterProps) {
  const t = copy[lang];
  const content = bootstrap?.content ?? {};
  const address = (lang === 'mr' ? content['contact_address']?.mr : content['contact_address']?.en) || 'Pune, Maharashtra, India';
  const hours = (lang === 'mr' ? content['business_hours']?.mr : content['business_hours']?.en) || 'By appointment';
  const instagramUrl = content['instagram_url']?.en || 'https://www.instagram.com/snehra__foreveryversionofyou';

  return (
    <footer className="bg-[#0C0B09] text-[#E5DFD3] border-t border-[#221E18]">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-16 md:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <BrandMark className="w-7 h-7" />
              <span className="font-serif text-2xl tracking-[0.22em] text-[#F5F1E8]">SNEHRA</span>
            </div>
            <p className="text-sm leading-relaxed text-[#AFA696] max-w-xs">
              {lang === 'mr'
                ? 'पुणे, महाराष्ट्र येथील सुवर्ण अलंकार दालन. तुमच्या प्रत्येक रूपासाठी.'
                : 'Fine gold jewellery house based in Pune, Maharashtra. Crafted for every version of you.'}
            </p>
            <div className="mt-6 flex items-center gap-4 text-xs">
              <button
                type="button"
                onClick={onToggleLang}
                className="underline underline-offset-4 text-[#C6A15B] hover:text-[#DCC082] cursor-pointer"
              >
                {lang === 'en' ? 'मराठी मध्ये पहा' : 'View in English'}
              </button>
              <span className="text-[#4D4539]" aria-hidden="true">·</span>
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#CFC6B6] hover:text-[#F5F1E8] underline underline-offset-4"
              >
                Instagram
              </a>
            </div>
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#F5F1E8] mb-4">
              {t.footerExplore}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#AFA696]">
              {[
                { label: t.navCollections, path: '/collections' },
                { label: t.featuredPieces, path: '/featured' },
                { label: t.newArrivals, path: '/new-arrivals' },
                { label: t.offersTitle, path: '/offers' },
                { label: t.navCustomise, path: '/customise' },
                { label: t.ratesTitle, path: '/rates' },
                { label: t.navTrack, path: '/track' },
                { label: lang === 'mr' ? 'शोध' : 'Search', path: '/search' },
                { label: `${t.wishlistTitle}${wishlistCount > 0 ? ` (${wishlistCount})` : ''}`, path: '/wishlist' },
              ].map((item) => (
                <li key={item.path}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.path)}
                    className="hover:text-[#C6A15B] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#F5F1E8] mb-4">
              {t.footerPolicies}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#AFA696]">
              {[
                { label: 'Privacy Policy', path: '/legal/privacy-policy' },
                { label: 'Terms & Conditions', path: '/legal/terms-and-conditions' },
                { label: 'Cookie Policy', path: '/legal/cookie-policy' },
                { label: 'Returns & Exchange', path: '/legal/return-and-refund-policy' },
                { label: 'Shipping Policy', path: '/legal/shipping-policy' },
                { label: 'Cancellation Policy', path: '/legal/cancellation-policy' },
                { label: 'Grievance Redressal', path: '/legal/grievance-redressal' },
              ].map((item) => (
                <li key={item.path}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.path)}
                    className="hover:text-[#C6A15B] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#F5F1E8] mb-4">
              {t.footerStudio}
            </h3>
            <p className="text-sm text-[#CFC6B6] leading-relaxed">{address}</p>
            <p className="mt-2 text-xs text-[#AFA696] leading-relaxed">{hours}</p>
            <div className="mt-5 flex flex-col items-start gap-2 text-sm text-[#AFA696]">
              <button
                type="button"
                onClick={() => onNavigate('/stores')}
                className="hover:text-[#C6A15B] transition-colors cursor-pointer"
              >
                {t.storesTitle}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/appointments')}
                className="hover:text-[#C6A15B] transition-colors cursor-pointer"
              >
                {t.bookAppointment}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="hover:text-[#C6A15B] transition-colors cursor-pointer"
              >
                {t.contactTitle}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/faq')}
                className="hover:text-[#C6A15B] transition-colors cursor-pointer"
              >
                FAQ
              </button>
            </div>
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-[#221E18] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#9E9585]">
          <p>© {new Date().getFullYear()} SNEHRA · Pune, Maharashtra, India</p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onReplayIntro}
              className="hover:text-[#C6A15B] transition-colors cursor-pointer"
            >
              {t.replayIntro}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenCookieSettings}
              className="hover:text-[#C6A15B] transition-colors cursor-pointer"
            >
              {t.cookieSettings}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
