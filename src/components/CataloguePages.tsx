import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search } from 'lucide-react';
import { ProductCard } from './ProductCard.tsx';
import { EASE_APPLE } from '../lib/motion.ts';
import { copy } from '../lib/i18n.ts';
import type { Language, PublicProduct, StorefrontBootstrap } from '../types/snehra.ts';

interface CataloguePageProps {
  mode: 'all' | 'category' | 'featured' | 'new' | 'search' | 'wishlist' | 'offers';
  categorySlug?: string;
  initialQuery?: string;
  lang: Language;
  bootstrap: StorefrontBootstrap | null;
  products: PublicProduct[];
  wishlist: number[];
  onToggleWishlist: (id: number) => void;
  onNavigate: (path: string) => void;
}

export function CataloguePage({
  mode,
  categorySlug,
  initialQuery = '',
  lang,
  bootstrap,
  products,
  wishlist,
  onToggleWishlist,
  onNavigate,
}: CataloguePageProps) {
  const t = copy[lang];
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [purityFilter, setPurityFilter] = useState('ALL');

  useEffect(() => {
    setSearchInput(initialQuery);
    setDebouncedQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchInput.trim().toLowerCase()), 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const categories = bootstrap?.categories ?? [];
  const activeCat = categories.find((c) => c.slug === categorySlug);

  const heading = useMemo(() => {
    if (mode === 'category' && activeCat) return lang === 'mr' && activeCat.nameMr ? activeCat.nameMr : activeCat.nameEn;
    if (mode === 'featured') return t.featuredPieces;
    if (mode === 'new') return t.newArrivals;
    if (mode === 'wishlist') return t.wishlistTitle;
    if (mode === 'search') return 'Search Catalogue';
    if (mode === 'offers') return t.offersTitle;
    return t.navCollections;
  }, [mode, activeCat, lang, t]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (mode === 'category' && categorySlug && p.categorySlug !== categorySlug) return false;
      if (mode === 'featured' && !p.isFeatured) return false;
      if (mode === 'new' && !p.isNewArrival) return false;
      if (mode === 'wishlist' && !wishlist.includes(p.id)) return false;
      if (purityFilter !== 'ALL' && p.purity !== purityFilter) return false;
      if (debouncedQuery) {
        const hay = `${p.nameEn} ${p.nameMr} ${p.sku} ${p.materials} ${p.subcategory} ${p.descriptionEn}`.toLowerCase();
        if (!hay.includes(debouncedQuery)) return false;
      }
      return true;
    });
  }, [products, mode, categorySlug, wishlist, purityFilter, debouncedQuery]);

  if (mode === 'offers') {
    const activeOffers = bootstrap?.offers ?? [];
    return (
      <div className="min-h-[75vh] bg-[#FAF7F2] text-[#1A1713] pt-28 pb-24 px-6 lg:px-10">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs tracking-[0.16em] text-[#846429]">SNEHRA</p>
          <h1 className="mt-2 font-serif text-5xl font-normal text-[#1A1713]">{t.offersTitle}</h1>

          {activeOffers.length === 0 ? (
            <div className="mt-10 border-t border-[#E4DDD0] pt-10">
              <p className="text-base text-[#5C5448] max-w-xl">
                There are no active promotional offers right now. SNEHRA does not display artificial discounts or countdown timers. Subscribe to studio announcements or request a private appointment directly.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/appointments')}
                className="mt-6 px-6 py-3 text-sm font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full cursor-pointer"
              >
                {t.bookAppointment}
              </button>
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
              {activeOffers.map((offer) => (
                <div key={offer.id} className="p-6 rounded-xl border border-[#E4DDD0] bg-[#FFFFFF]">
                  <p className="text-xs text-[#846429] font-mono">{offer.discountLabel}</p>
                  <h2 className="mt-2 font-serif text-2xl">{lang === 'mr' && offer.titleMr ? offer.titleMr : offer.titleEn}</h2>
                  <p className="mt-2 text-sm text-[#5C5448]">
                    {lang === 'mr' && offer.descriptionMr ? offer.descriptionMr : offer.descriptionEn}
                  </p>
                  {offer.validUntil && (
                    <p className="mt-4 text-xs text-[#5C5448]">Valid until {offer.validUntil}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] bg-[#FAF7F2] text-[#1A1713] pt-28 pb-24 px-6 lg:px-10">
      <div className="max-w-7xl mx-auto">
        <p className="text-xs tracking-[0.16em] text-[#846429]">SNEHRA Catalogue</p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl font-normal text-[#1A1713]">{heading}</h1>
        {mode === 'category' && activeCat && (
          <p className="mt-3 text-sm text-[#5C5448] max-w-2xl">
            {lang === 'mr' && activeCat.descriptionMr ? activeCat.descriptionMr : activeCat.descriptionEn}
          </p>
        )}

        {/* Controls Bar */}
        <div className="mt-8 pb-6 border-b border-[#E4DDD0] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {[
              { slug: '', label: t.all, path: '/collections' },
              ...categories.map((c) => ({
                slug: c.slug,
                label: lang === 'mr' && c.nameMr ? c.nameMr : c.nameEn,
                path: `/collections/${c.slug}`,
              })),
            ].map((tab) => {
              const active = (mode === 'all' && tab.slug === '') || (mode === 'category' && categorySlug === tab.slug);
              return (
                <button
                  key={tab.path}
                  type="button"
                  onClick={() => onNavigate(tab.path)}
                  className={`relative px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#1A1713]' : 'text-[#5C5448] hover:text-[#1A1713]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <motion.span
                      layoutId="catalogue-cat-underline"
                      transition={{ duration: 0.25, ease: EASE_APPLE }}
                      className="absolute left-3 right-3 bottom-0 h-[2px] bg-[#C6A15B]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center border-b border-[#CFC6B6] focus-within:border-[#846429] pb-1.5 min-w-[220px]">
              <Search className="w-4 h-4 text-[#5C5448] mr-2 shrink-0" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="w-full bg-transparent text-sm text-[#1A1713] placeholder:text-[#7D7466] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by gold purity"
              value={purityFilter}
              onChange={(e) => setPurityFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-transparent border border-[#CFC6B6] rounded-lg text-[#1A1713] cursor-pointer"
            >
              <option value="ALL">All Purities</option>
              <option value="22K">22K Gold</option>
              <option value="18K">18K Gold</option>
              <option value="24K">24K Gold</option>
            </select>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              lang={lang}
              isWishlisted={wishlist.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onOpenProduct={(slug) => onNavigate(`/product/${slug}`)}
            />
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="py-16 text-center">
            <p className="text-sm text-[#5C5448]">{t.noProducts}</p>
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setPurityFilter('ALL');
                onNavigate('/collections');
              }}
              className="mt-4 px-5 py-2.5 text-xs font-medium border border-[#1A1713] rounded-full cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
