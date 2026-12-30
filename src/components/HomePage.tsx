import { useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowRight, ChevronDown, Search } from 'lucide-react';
import {
  ATELIER_IMAGE,
  BANGLES_IMAGE,
  BRIDAL_IMAGE,
  EARRINGS_IMAGE,
  HERO_IMAGE,
  type Language,
  type PublicProduct,
  type StorefrontBootstrap,
} from '../types/snehra.ts';
import { SmartImage } from './SmartImage.tsx';
import { ProductCard } from './ProductCard.tsx';
import {
  EASE_APPLE,
  fadeUpItem,
  formatInr,
  staggerContainer,
  VIEWPORT_ONCE,
} from '../lib/motion.ts';
import { copy, faqItems } from '../lib/i18n.ts';

interface HomePageProps {
  lang: Language;
  bootstrap: StorefrontBootstrap | null;
  products: PublicProduct[];
  wishlist: number[];
  embedsAllowed: boolean;
  onEnableEmbeds: () => void;
  onToggleWishlist: (id: number) => void;
  onNavigate: (path: string) => void;
}

const SHOWCASE_CHAPTERS = [
  {
    id: 'collar',
    titleEn: 'Architectural Gold',
    titleMr: 'वास्तुशिल्पीय सुवर्ण रचना',
    bodyEn: 'Articulated collar geometry engineered to sit weightlessly across the collarbone, catching warm ambient light from every angle.',
    bodyMr: 'मानेभोवती सहजपणे बसणारे आणि प्रत्येक कोनातून उबदार प्रकाश परावर्तित करणारे सुवर्ण हार.',
    image: HERO_IMAGE,
  },
  {
    id: 'bridal',
    titleEn: 'Hand-Pierced Filigree',
    titleMr: 'हाताने घडवलेली फिलिग्री',
    bodyEn: 'Traditional openwork medallions paired with delicate golden droplets, shaped for ceremonial heirlooms and bridal layering.',
    bodyMr: 'वधू अलंकारांसाठी पारंपरिक नक्षीकाम आणि नाजूक सुवर्ण मण्यांची कलात्मक जोड.',
    image: BRIDAL_IMAGE,
  },
  {
    id: 'kadas',
    titleEn: 'Contrasting Surface Finishes',
    titleMr: 'पोतांची कलात्मक गुंफण',
    bodyEn: 'Soft hammered matte, crisp mirror dome, and carved floral relief crafted to stack effortlessly together.',
    bodyMr: 'मॅट हॅमर्ड, मिरर पॉलिश आणि नक्षीदार अशा तीन पोतांच्या बांगड्यांचा सुंदर संच.',
    image: BANGLES_IMAGE,
  },
  {
    id: 'jhumkas',
    titleEn: 'Granulated Balance',
    titleMr: 'संतुलित आणि नाजूक झुमके',
    bodyEn: 'Hand-soldered rawa beadwork and proportioned bell silhouettes calibrated for all-day comfort.',
    bodyMr: 'दिवसभर आरामदायी वापरासाठी संतुलित वजनाचे पारंपरिक झुमके.',
    image: EARRINGS_IMAGE,
  },
];

export function HomePage({
  lang,
  bootstrap,
  products,
  wishlist,
  embedsAllowed,
  onEnableEmbeds,
  onToggleWishlist,
  onNavigate,
}: HomePageProps) {
  const t = copy[lang];
  const prefersReduced = useReducedMotion();
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroSearch, setHeroSearch] = useState('');

  // Pointer-driven subtle parallax on hero visual
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 120, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 120, damping: 24 });
  const imgX = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);
  const imgY = useTransform(smoothY, [-0.5, 0.5], [-10, 10]);

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  // Scroll-driven secondary pinned storytelling section
  const showcaseRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: showcaseRef,
    offset: ['start start', 'end end'],
  });
  const [chapterIndex, setChapterIndex] = useState(0);
  const zoomScale = useTransform(scrollYProgress, [0, 0.5, 1], [1, 1.06, 1.02]);

  scrollYProgress.on('change', (v) => {
    const idx = Math.min(SHOWCASE_CHAPTERS.length - 1, Math.floor(v * SHOWCASE_CHAPTERS.length));
    if (idx !== chapterIndex) setChapterIndex(idx);
  });

  const content = bootstrap?.content ?? {};
  const eyebrow = (lang === 'mr' ? content['hero_eyebrow']?.mr : content['hero_eyebrow']?.en) || 'Pune, Maharashtra · Fine Gold Jewellery';
  const headline = (lang === 'mr' ? content['hero_headline']?.mr : content['hero_headline']?.en) || 'For every version of you.';
  const subheadline = (lang === 'mr' ? content['hero_subheadline']?.mr : content['hero_subheadline']?.en) || 'Sculptural gold silhouettes crafted with quiet restraint — uniting heritage craft and contemporary form.';
  const storyTitle = (lang === 'mr' ? content['brand_story_title']?.mr : content['brand_story_title']?.en) || t.craftsmanshipTitle;
  const storyBody = (lang === 'mr' ? content['brand_story_body']?.mr : content['brand_story_body']?.en) || 'At SNEHRA in Pune, every design begins on paper — balancing light, proportion, and comfort.';

  const categories = bootstrap?.categories ?? [];
  const filteredProducts = useMemo(() => {
    const base = activeCategory === 'all'
      ? products
      : products.filter((p) => p.categorySlug === activeCategory);
    return base.slice(0, 6);
  }, [products, activeCategory]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroSearch.trim();
    onNavigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  return (
    <div className="bg-[#0C0B09]">
      {/* 1. Full-Screen Cinematic Primary Hero */}
      <section
        onPointerMove={handleHeroPointerMove}
        className="relative min-h-[100svh] flex items-end md:items-center overflow-hidden bg-[#0C0B09]"
      >
        <motion.div
          style={prefersReduced ? undefined : { x: imgX, y: imgY, scale: 1.05 }}
          className="absolute inset-0"
        >
          <SmartImage
            src={HERO_IMAGE}
            alt="Handcrafted 22K gold collar necklace and matching earrings by SNEHRA"
            containerClassName="w-full h-full"
            className="w-full h-full object-cover object-center md:object-right"
            priority
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0C0B09]/92 via-[#0C0B09]/55 to-[#0C0B09]/15"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0C0B09] via-transparent to-[#0C0B09]/35"
          />
        </motion.div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-6 lg:px-10 pt-28 pb-16 md:py-24">
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="max-w-xl"
          >
            <motion.p variants={fadeUpItem} className="text-xs tracking-[0.18em] text-[#C6A15B]">
              {eyebrow}
            </motion.p>
            <motion.h1
              variants={fadeUpItem}
              className="mt-4 font-serif text-5xl sm:text-6xl lg:text-7xl font-normal leading-[1.03] tracking-tight text-[#F5F1E8]"
            >
              {headline}
            </motion.h1>
            <motion.p
              variants={fadeUpItem}
              className="mt-6 text-base md:text-lg leading-relaxed text-[#CFC6B6] max-w-md"
            >
              {subheadline}
            </motion.p>

            <motion.div variants={fadeUpItem} className="mt-9 flex flex-wrap items-center gap-4">
              <motion.button
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onNavigate('/collections')}
                className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-medium bg-[#C6A15B] text-[#0C0B09] rounded-full hover:bg-[#DCC082] transition-colors cursor-pointer"
              >
                {t.exploreCollection}
                <ArrowRight className="w-4 h-4" />
              </motion.button>
              <button
                type="button"
                onClick={() => onNavigate('/customise')}
                className="inline-flex items-center px-6 py-3.5 text-sm font-medium text-[#F5F1E8] border border-[#4D4539] rounded-full hover:border-[#C6A15B] transition-colors cursor-pointer"
              >
                {t.navCustomise}
              </button>
            </motion.div>

            {/* Quiet inline catalogue search */}
            <motion.form
              variants={fadeUpItem}
              onSubmit={handleSearchSubmit}
              className="mt-10 max-w-sm flex items-center border-b border-[#3E372D] focus-within:border-[#C6A15B] transition-colors pb-2"
            >
              <Search className="w-4 h-4 text-[#AFA696] mr-3 shrink-0" />
              <input
                type="search"
                value={heroSearch}
                onChange={(e) => setHeroSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="w-full bg-transparent text-sm text-[#F5F1E8] placeholder:text-[#8E8577] focus:outline-none"
              />
            </motion.form>
          </motion.div>
        </div>
      </section>

      {/* 2. Scroll-Driven Secondary Storytelling Showcase (Apple-inspired pinned section) */}
      <section
        ref={showcaseRef}
        className={`relative bg-[#0C0B09] text-[#F5F1E8] ${prefersReduced ? 'py-20' : 'md:h-[260vh]'}`}
      >
        <div className={`${prefersReduced ? '' : 'md:sticky md:top-0 md:h-screen'} flex items-center`}>
          <div className="w-full max-w-7xl mx-auto px-6 lg:px-10 py-16 md:py-0 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-5 order-2 lg:order-1">
              <p className="text-xs tracking-[0.18em] text-[#C6A15B] mb-5">
                Design Study
              </p>
              <div className="space-y-6">
                {SHOWCASE_CHAPTERS.map((chap, idx) => {
                  const active = idx === chapterIndex;
                  return (
                    <button
                      key={chap.id}
                      type="button"
                      onClick={() => setChapterIndex(idx)}
                      className={`block text-left w-full border-t pt-4 transition-colors cursor-pointer ${
                        active ? 'border-[#C6A15B]' : 'border-[#27231D] hover:border-[#4D4539]'
                      }`}
                    >
                      <h2
                        className={`font-serif text-2xl md:text-3xl transition-colors ${
                          active ? 'text-[#F5F1E8]' : 'text-[#877E70]'
                        }`}
                      >
                        {lang === 'mr' ? chap.titleMr : chap.titleEn}
                      </h2>
                      {(active || prefersReduced) && (
                        <p className="mt-2 text-sm leading-relaxed text-[#B9B0A0]">
                          {lang === 'mr' ? chap.bodyMr : chap.bodyEn}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 order-1 lg:order-2">
              <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#151310]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={SHOWCASE_CHAPTERS[chapterIndex].id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.55, ease: EASE_APPLE }}
                    style={prefersReduced ? undefined : { scale: zoomScale }}
                    className="w-full h-full"
                  >
                    <SmartImage
                      src={SHOWCASE_CHAPTERS[chapterIndex].image}
                      alt={SHOWCASE_CHAPTERS[chapterIndex].titleEn}
                      containerClassName="w-full h-full"
                    />
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Explore by Category — Light Alabaster Transition */}
      <section className="bg-[#FAF7F2] text-[#1A1713] py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={VIEWPORT_ONCE}
            variants={fadeUpItem}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12"
          >
            <div>
              <p className="text-xs tracking-[0.16em] text-[#846429]">Collections</p>
              <h2 className="mt-2 font-serif text-4xl md:text-5xl font-normal text-[#1A1713]">
                {t.exploreByCategory}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/collections')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1A1713] hover:text-[#846429] transition-colors cursor-pointer"
            >
              {t.viewAll}
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {categories.map((cat) => (
              <motion.button
                key={cat.id}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigate(`/collections/${cat.slug}`)}
                className="group text-left flex flex-col cursor-pointer"
              >
                <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#ECE5D7]">
                  <SmartImage
                    src={cat.imageUrl}
                    alt={lang === 'mr' && cat.nameMr ? cat.nameMr : cat.nameEn}
                    containerClassName="w-full h-full"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <span className="mt-3 font-serif text-xl text-[#1A1713] group-hover:text-[#846429] transition-colors">
                  {lang === 'mr' && cat.nameMr ? cat.nameMr : cat.nameEn}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Featured Pieces & Interactive Collection Filters */}
      <section className="bg-[#FAF7F2] text-[#1A1713] pb-24 md:pb-32">
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-t border-[#E4DDD0] pt-16 mb-10">
            <div>
              <p className="text-xs tracking-[0.16em] text-[#846429]">Curated</p>
              <h2 className="mt-2 font-serif text-4xl md:text-5xl font-normal text-[#1A1713]">
                {t.featuredPieces}
              </h2>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {[{ slug: 'all', label: t.all }, ...categories.map((c) => ({ slug: c.slug, label: lang === 'mr' && c.nameMr ? c.nameMr : c.nameEn }))].map(
                (tab) => {
                  const active = activeCategory === tab.slug;
                  return (
                    <button
                      key={tab.slug}
                      type="button"
                      onClick={() => setActiveCategory(tab.slug)}
                      className={`relative px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active ? 'text-[#1A1713]' : 'text-[#5C5448] hover:text-[#1A1713]'
                      }`}
                    >
                      {tab.label}
                      {active && (
                        <motion.span
                          layoutId="home-filter-underline"
                          transition={{ duration: 0.25, ease: EASE_APPLE }}
                          className="absolute left-3 right-3 bottom-0 h-[2px] bg-[#C6A15B]"
                        />
                      )}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <AnimatePresence mode="popLayout">
            <motion.div
              layout
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7"
            >
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  lang={lang}
                  isWishlisted={wishlist.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onOpenProduct={(slug) => onNavigate(`/product/${slug}`)}
                />
              ))}
            </motion.div>
          </AnimatePresence>

          {filteredProducts.length === 0 && (
            <p className="py-12 text-center text-sm text-[#5C5448]">{t.noProducts}</p>
          )}
        </div>
      </section>

      {/* 5. Atelier Storytelling & Bespoke Section — Obsidian Dark */}
      <section className="bg-[#0C0B09] text-[#F5F1E8] py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-stretch">
          <div className="lg:col-span-7">
            <SmartImage
              src={ATELIER_IMAGE}
              alt="SNEHRA jewellery design workbench in natural golden hour light"
              containerClassName="w-full h-full min-h-[340px] rounded-2xl overflow-hidden bg-[#151310]"
            />
          </div>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={VIEWPORT_ONCE}
            variants={staggerContainer}
            className="lg:col-span-5 flex flex-col justify-center"
          >
            <motion.p variants={fadeUpItem} className="text-xs tracking-[0.18em] text-[#C6A15B]">
              The Pune Atelier
            </motion.p>
            <motion.h2
              variants={fadeUpItem}
              className="mt-3 font-serif text-4xl md:text-5xl font-normal leading-tight text-[#F5F1E8]"
            >
              {storyTitle}
            </motion.h2>
            <motion.p variants={fadeUpItem} className="mt-5 text-sm md:text-base leading-relaxed text-[#B9B0A0]">
              {storyBody}
            </motion.p>
            <motion.div variants={fadeUpItem} className="mt-8 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/customise')}
                className="px-6 py-3 text-sm font-medium bg-[#C6A15B] text-[#0C0B09] rounded-full hover:bg-[#DCC082] transition-colors cursor-pointer"
              >
                Start a Custom Request
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/about')}
                className="px-6 py-3 text-sm font-medium border border-[#3E372D] rounded-full text-[#F5F1E8] hover:border-[#C6A15B] transition-colors cursor-pointer"
              >
                Read Our Story
              </button>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* 6. Transparent Reference Rates Notice + FAQ */}
      <section className="bg-[#FAF7F2] text-[#1A1713] py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-14">
          <div className="lg:col-span-5">
            <p className="text-xs tracking-[0.16em] text-[#846429]">Transparency</p>
            <h2 className="mt-2 font-serif text-4xl font-normal text-[#1A1713]">{t.ratesTitle}</h2>

            {bootstrap?.metalRates.status === 'available' && bootstrap.metalRates.rates.length > 0 ? (
              <div className="mt-6 space-y-3 border-t border-[#E4DDD0] pt-5">
                {bootstrap.metalRates.rates.map((r) => (
                  <div key={r.metal} className="flex items-baseline justify-between border-b border-[#ECE5D7] pb-2.5">
                    <div>
                      <span className="text-sm font-medium text-[#1A1713]">{r.metal.replace('_', ' ')}</span>
                      <p className="text-xs text-[#5C5448]">{r.sourceName} · {r.publishedAtIst}</p>
                    </div>
                    <span className="font-mono text-sm font-medium tabular-nums text-[#1A1713]">
                      {formatInr(r.ratePerGramInr)} / g
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-5 text-sm leading-relaxed text-[#5C5448]">
                Verified daily gold and silver benchmark rates are not yet connected to a live feed. Every quotation clearly separates metal weight, verified rate, making charges, gemstone charges, and GST.
              </p>
            )}

            <button
              type="button"
              onClick={() => onNavigate('/rates')}
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#846429] hover:text-[#1A1713] transition-colors cursor-pointer"
            >
              View Pricing & Rates Policy
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs tracking-[0.16em] text-[#846429]">Support</p>
            <h2 className="mt-2 font-serif text-4xl font-normal text-[#1A1713] mb-6">{t.faqTitle}</h2>
            <div className="border-t border-[#E4DDD0]">
              {faqItems.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.qEn} className="border-b border-[#E4DDD0]">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="font-medium text-sm md:text-base text-[#1A1713]">
                        {lang === 'mr' ? item.qMr : item.qEn}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#846429] shrink-0 transition-transform duration-200 ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.25, ease: EASE_APPLE }}
                          className="overflow-hidden"
                        >
                          <p className="pb-5 text-sm leading-relaxed text-[#5C5448]">
                            {lang === 'mr' ? item.aMr : item.aEn}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 6.5 Consent-Gated Instagram Lookbook Showcase */}
      <section className="bg-[#0C0B09] text-[#F5F1E8] py-20 md:py-24">
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs tracking-[0.18em] text-[#C6A15B]">{t.lookbookHandle}</p>
              <h2 className="mt-2 font-serif text-3xl md:text-5xl font-normal text-[#F5F1E8]">
                {t.lookbookTitle}
              </h2>
            </div>
            <a
              href={bootstrap?.content['instagram_url']?.en || 'https://www.instagram.com/snehra__foreveryversionofyou'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C6A15B] hover:text-[#DCC082] transition-colors"
            >
              {t.visitInstagram}
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[HERO_IMAGE, BRIDAL_IMAGE, BANGLES_IMAGE, EARRINGS_IMAGE].map((src, i) => (
              <div key={src} className="aspect-square rounded-xl overflow-hidden bg-[#151310]">
                <SmartImage
                  src={src}
                  alt={`SNEHRA studio lookbook frame ${i + 1}`}
                  containerClassName="w-full h-full"
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                />
              </div>
            ))}
          </div>

          {!embedsAllowed ? (
            <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#27231D] pt-5 text-xs text-[#B9B0A0]">
              <p>{t.lookbookConsentNote}</p>
              <button
                type="button"
                onClick={onEnableEmbeds}
                className="px-4 py-2 text-xs font-medium border border-[#4D4539] text-[#F5F1E8] rounded-full hover:border-[#C6A15B] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.enableEmbeds}
              </button>
            </div>
          ) : (
            <div className="mt-6 border-t border-[#27231D] pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#B9B0A0]">
              <p>
                {lang === 'mr'
                  ? 'तृतीय-पक्ष एम्बेड्स सुरू आहेत. ताज्या पोस्टसाठी इंस्टाग्राम प्रोफाइल उघडा.'
                  : 'Third-party embeds are enabled in your privacy preferences.'}
              </p>
              <a
                href={bootstrap?.content['instagram_url']?.en || 'https://www.instagram.com/snehra__foreveryversionofyou'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 text-xs font-medium bg-[#C6A15B] text-[#0C0B09] rounded-full whitespace-nowrap shrink-0"
              >
                {t.visitInstagram}
              </a>
            </div>
          )}
        </div>
      </section>

      {/* 7. Quiet Private Appointment Band */}
      <section className="bg-[#F0EBE0] text-[#1A1713] py-20 border-t border-[#E4DDD0]">
        <div className="max-w-4xl mx-auto px-6 lg:px-10 text-center">
          <p className="text-xs tracking-[0.16em] text-[#846429]">Private Consultation</p>
          <h2 className="mt-3 font-serif text-4xl md:text-5xl font-normal text-[#1A1713]">
            Experience SNEHRA in Pune.
          </h2>
          <p className="mt-4 text-sm md:text-base text-[#5C5448] max-w-xl mx-auto">
            Request a one-on-one viewing or bespoke jewellery consultation at our Pune atelier.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('/appointments')}
              className="px-7 py-3.5 text-sm font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full hover:bg-[#332E27] transition-colors cursor-pointer"
            >
              {t.bookAppointment}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="px-7 py-3.5 text-sm font-medium border border-[#BDB3A2] text-[#1A1713] rounded-full hover:border-[#1A1713] transition-colors cursor-pointer"
            >
              {t.contactTitle}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
