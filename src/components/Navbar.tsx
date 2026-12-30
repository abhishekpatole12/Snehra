import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Menu, Search, X } from 'lucide-react';
import { copy } from '../lib/i18n.ts';
import type { Language } from '../types/snehra.ts';
import { EASE_APPLE } from '../lib/motion.ts';

interface NavbarProps {
  currentPath: string;
  lang: Language;
  onToggleLang: () => void;
  onNavigate: (path: string) => void;
  wishlistCount: number;
}

export function Navbar({
  currentPath,
  lang,
  onToggleLang,
  onNavigate,
  wishlistCount,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = copy[lang];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems = [
    { path: '/collections', label: t.navCollections },
    { path: '/about', label: t.navAbout },
    { path: '/customise', label: t.navCustomise },
    { path: '/rates', label: t.navRates },
    { path: '/track', label: t.navTrack },
  ];

  const isDarkHero = currentPath === '/' && !scrolled;

  const handleLink = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-300 ${
          isDarkHero
            ? 'bg-gradient-to-b from-[#0C0B09]/75 to-transparent text-[#F5F1E8]'
            : 'bg-[#0C0B09]/92 backdrop-blur-md border-b border-[#27231D] text-[#F5F1E8]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 md:h-[72px] flex items-center justify-between gap-6">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleLink('/')}
            className="font-serif text-xl md:text-2xl font-medium tracking-[0.22em] text-[#F5F1E8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            SNEHRA
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-[13px] font-medium tracking-wide"
          >
            {navItems.map((item) => {
              const active =
                currentPath === item.path ||
                (item.path === '/collections' &&
                  (currentPath.startsWith('/collections') || currentPath.startsWith('/product')));
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleLink(item.path)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-[#C6A15B]' : 'text-[#E5DFD3] hover:text-[#F5F1E8]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="nav-active-underline"
                      transition={{ duration: 0.3, ease: EASE_APPLE }}
                      className="absolute left-0 right-0 -bottom-0.5 h-[1px] bg-[#C6A15B]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quick utility icons + primary CTA */}
          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleLink('/search')}
              aria-label={t.searchPlaceholder}
              className="hidden md:inline-flex items-center justify-center w-9 h-9 text-[#E5DFD3] hover:text-[#C6A15B] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleLink('/wishlist')}
              aria-label={`${t.wishlistTitle} (${wishlistCount})`}
              className="hidden md:inline-flex items-center justify-center relative w-9 h-9 text-[#E5DFD3] hover:text-[#C6A15B] transition-colors cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${wishlistCount > 0 ? 'fill-[#C6A15B] text-[#C6A15B]' : ''}`} />
              {wishlistCount > 0 && (
                <span className="ml-0.5 text-[10px] font-mono tabular-nums text-[#C6A15B]">{wishlistCount}</span>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleLang}
              className="hidden md:inline-flex items-center px-2.5 py-1 text-[11px] font-medium text-[#E5DFD3] hover:text-[#C6A15B] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {t.switchLang}
            </button>
            <button
              type="button"
              onClick={() => handleLink('/appointments')}
              className="hidden md:inline-flex items-center px-5 py-2 text-xs font-medium tracking-wide bg-[#C6A15B] text-[#0C0B09] rounded-full hover:bg-[#DCC082] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navBook}
            </button>
            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#F5F1E8] cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: EASE_APPLE }}
            className="fixed inset-x-0 top-16 z-30 bg-[#0C0B09] border-b border-[#27231D] px-6 py-6 md:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
              {[
                { path: '/collections', label: t.navCollections },
                { path: '/new-arrivals', label: t.newArrivals },
                { path: '/featured', label: t.featuredPieces },
                { path: '/about', label: t.navAbout },
                { path: '/customise', label: t.navCustomise },
                { path: '/rates', label: t.navRates },
                { path: '/track', label: t.navTrack },
                { path: '/search', label: lang === 'mr' ? 'शोध' : 'Search' },
                { path: '/wishlist', label: `${t.wishlistTitle}${wishlistCount > 0 ? ` (${wishlistCount})` : ''}` },
                { path: '/stores', label: t.storesTitle },
                { path: '/contact', label: t.contactTitle },
              ].map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleLink(item.path)}
                  className="text-left py-2.5 text-sm text-[#E5DFD3] hover:text-[#C6A15B] border-b border-[#1D1A15] cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
              <div className="pt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleLink('/appointments')}
                  className="flex-1 px-4 py-3 text-xs font-medium bg-[#C6A15B] text-[#0C0B09] rounded-full cursor-pointer"
                >
                  {t.bookAppointment}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleLang();
                    setMobileOpen(false);
                  }}
                  className="px-4 py-3 text-xs font-medium border border-[#3E372D] text-[#F5F1E8] rounded-full cursor-pointer"
                >
                  {t.switchLang}
                </button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
