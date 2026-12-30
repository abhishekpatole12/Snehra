import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Heart,
  Maximize2,
  X,
} from 'lucide-react';
import { SmartImage } from './SmartImage.tsx';
import { ProductCard } from './ProductCard.tsx';
import { EASE_APPLE, formatInr } from '../lib/motion.ts';
import { copy } from '../lib/i18n.ts';
import type { Language, PublicProduct, StorefrontBootstrap } from '../types/snehra.ts';

interface ProductDetailPageProps {
  slug: string;
  lang: Language;
  bootstrap: StorefrontBootstrap | null;
  wishlist: number[];
  onToggleWishlist: (id: number) => void;
  onNavigate: (path: string) => void;
}

export function ProductDetailPage({
  slug,
  lang,
  bootstrap,
  wishlist,
  onToggleWishlist,
  onNavigate,
}: ProductDetailPageProps) {
  const t = copy[lang];
  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [related, setRelated] = useState<PublicProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeImg, setActiveImg] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setActiveImg(0);
    setSelectedVariant(0);
    fetch(`/api/public/products/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Product not found.');
        return res.json();
      })
      .then((data) => {
        if (!cancelled) {
          setProduct(data.product);
          setRelated(data.related ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) setError('We could not locate this piece.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-[80vh] bg-[#FAF7F2] pt-28 pb-20 px-6 lg:px-10">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 animate-pulse">
          <div className="lg:col-span-7 aspect-[4/3] bg-[#ECE5D7] rounded-2xl" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-4 w-32 bg-[#ECE5D7] rounded" />
            <div className="h-12 w-3/4 bg-[#ECE5D7] rounded" />
            <div className="h-24 w-full bg-[#ECE5D7] rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-[75vh] bg-[#FAF7F2] text-[#1A1713] pt-36 pb-24 px-6 text-center">
        <h1 className="font-serif text-4xl">{error || 'Piece unavailable'}</h1>
        <button
          type="button"
          onClick={() => onNavigate('/collections')}
          className="mt-6 px-6 py-3 text-sm bg-[#1A1713] text-[#FAF7F2] rounded-full cursor-pointer"
        >
          {t.exploreCollection}
        </button>
      </div>
    );
  }

  const images = product.images?.length > 0 ? product.images : [''];
  const title = lang === 'mr' && product.nameMr ? product.nameMr : product.nameEn;
  const description = lang === 'mr' && product.descriptionMr ? product.descriptionMr : product.descriptionEn;
  const categoryName = lang === 'mr' && product.categoryNameMr ? product.categoryNameMr : product.categoryNameEn;
  const isWishlisted = wishlist.includes(product.id);
  const whatsappRaw = (bootstrap?.content?.['contact_whatsapp']?.en ?? '').replace(/[^0-9]/g, '');

  const hasVerifiedPrice = product.basePriceInr !== null && Number(product.basePriceInr) > 0;
  const base = Number(product.basePriceInr ?? 0);
  const making = Number(product.makingChargesInr ?? 0);
  const gems = Number(product.gemstoneChargesInr ?? 0);
  const addl = Number(product.additionalChargesInr ?? 0);
  const discPct = Number(product.discountPercent ?? 0);
  const taxPct = Number(product.taxRatePercent ?? 3);
  const subtotal = Math.max(0, (base + making + gems + addl) * (1 - discPct / 100));
  const gstAmount = subtotal * (taxPct / 100);
  const estimatedTotal = subtotal + gstAmount;

  const stepImg = (delta: number) => {
    setActiveImg((prev) => (prev + delta + images.length) % images.length);
  };

  return (
    <div className="bg-[#FAF7F2] text-[#1A1713] pt-24 md:pt-28 pb-24">
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-2 text-xs text-[#5C5448]">
          <button
            type="button"
            onClick={() => onNavigate('/collections')}
            className="inline-flex items-center gap-1 hover:text-[#1A1713] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t.navCollections}
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigate(`/collections/${product.categorySlug}`)}
            className="hover:text-[#1A1713] cursor-pointer"
          >
            {categoryName}
          </button>
          <span aria-hidden="true">/</span>
          <span className="text-[#1A1713] truncate">{title}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Sticky Gallery */}
          <div className="lg:col-span-7 lg:sticky lg:top-24">
            <div
              onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
              onTouchEnd={(e) => {
                if (touchStartX === null) return;
                const diff = e.changedTouches[0].clientX - touchStartX;
                if (Math.abs(diff) > 40) stepImg(diff < 0 ? 1 : -1);
                setTouchStartX(null);
              }}
              className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#ECE5D7]"
            >
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                aria-label="Toggle image zoom"
                className="block w-full h-full cursor-zoom-in"
              >
                <SmartImage
                  src={images[activeImg]}
                  alt={`${title} view ${activeImg + 1}`}
                  containerClassName="w-full h-full"
                  className={`w-full h-full object-cover transition-transform duration-500 ${
                    zoomed ? 'scale-150' : 'scale-100'
                  }`}
                  priority
                />
              </button>

              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Open full-screen image viewer"
                className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0C0B09]/75 text-[#F5F1E8] rounded-full backdrop-blur-sm hover:bg-[#0C0B09] cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                {t.viewFullScreen}
              </button>

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() => stepImg(-1)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#FAF7F2]/85 flex items-center justify-center text-[#1A1713] cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => stepImg(1)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#FAF7F2]/85 flex items-center justify-center text-[#1A1713] cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() => setActiveImg(i)}
                    className={`w-24 aspect-[4/3] rounded-lg overflow-hidden shrink-0 border-2 transition-colors cursor-pointer ${
                      i === activeImg ? 'border-[#C6A15B]' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <SmartImage src={img} alt={`${title} thumbnail ${i + 1}`} containerClassName="w-full h-full" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Purchase & Enquiry Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="flex items-center gap-2 text-xs text-[#5C5448]">
              <span>{categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
              <span aria-hidden="true">·</span>
              <span>{product.purity}</span>
            </div>

            <h1 className="mt-2 font-serif text-4xl md:text-5xl font-normal text-[#1A1713] leading-tight">
              {title}
            </h1>

            <div className="mt-5 pb-5 border-b border-[#E4DDD0]">
              {hasVerifiedPrice ? (
                <div className="space-y-1.5">
                  <p className="font-mono text-2xl font-medium tabular-nums text-[#1A1713]">
                    {formatInr(estimatedTotal)}
                  </p>
                  <p className="text-xs text-[#5C5448]">
                    Estimated total inclusive of GST ({taxPct}%). Exact final invoice confirmed upon weight verification.
                  </p>
                  <div className="mt-3 pt-3 border-t border-[#ECE5D7] space-y-1 text-xs text-[#5C5448] tabular-nums">
                    <div className="flex justify-between"><span>{t.metalValue}</span><span>{formatInr(base)}</span></div>
                    {making > 0 && <div className="flex justify-between"><span>{t.makingValue}</span><span>{formatInr(making)}</span></div>}
                    {gems > 0 && <div className="flex justify-between"><span>{t.gemAddl}</span><span>{formatInr(gems)}</span></div>}
                    {addl > 0 && <div className="flex justify-between"><span>Additional Charges</span><span>{formatInr(addl)}</span></div>}
                    <div className="flex justify-between"><span>{t.gstPct} ({taxPct}%)</span><span>{formatInr(gstAmount)}</span></div>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="font-serif text-2xl text-[#1A1713]">{t.priceOnEnquiry}</p>
                  <p className="mt-1 text-xs text-[#5C5448]">
                    Quoted individually based on verified metal weight, daily reference rate, making charges, and GST.
                  </p>
                </div>
              )}
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#3D372E]">{description}</p>

            {/* Variants */}
            {product.variants?.length > 0 && (
              <div className="mt-6">
                <p className="text-xs font-medium text-[#5C5448] mb-2.5">{t.options}</p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v, idx) => (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => setSelectedVariant(idx)}
                      className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        selectedVariant === idx
                          ? 'border-[#1A1713] bg-[#1A1713] text-[#FAF7F2]'
                          : 'border-[#D5CCBC] text-[#1A1713] hover:border-[#846429]'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center justify-between text-xs text-[#5C5448]">
              <span>{t.availability}</span>
              <span className="font-medium text-[#1A1713]">{product.availability}</span>
            </div>

            {/* Action Buttons */}
            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={() => onNavigate(`/customise?product=${encodeURIComponent(product.slug)}`)}
                className="w-full py-3.5 px-6 text-sm font-medium bg-[#1A1713] text-[#FAF7F2] rounded-full hover:bg-[#332E27] transition-colors cursor-pointer"
              >
                {t.requestQuote}
              </button>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  className="flex-1 py-3 px-4 inline-flex items-center justify-center gap-2 text-xs font-medium border border-[#D5CCBC] rounded-full hover:border-[#846429] transition-colors cursor-pointer"
                >
                  <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#846429] text-[#846429]' : ''}`} />
                  {isWishlisted ? t.savedInWishlist : t.saveToWishlist}
                </button>
                {whatsappRaw && (
                  <a
                    href={`https://wa.me/${whatsappRaw}?text=${encodeURIComponent(
                      `Hello SNEHRA, I would like to enquire about ${product.nameEn} (SKU: ${product.sku}).`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-3 px-4 inline-flex items-center justify-center text-xs font-medium border border-[#D5CCBC] rounded-full hover:border-[#846429] transition-colors"
                  >
                    {t.whatsappEnquiry}
                  </a>
                )}
              </div>
            </div>

            {/* Specifications */}
            <div className="mt-9 border-t border-[#E4DDD0] pt-6">
              <h2 className="font-serif text-2xl text-[#1A1713] mb-4">{t.specs}</h2>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4 border-b border-[#ECE5D7] pb-2">
                  <dt className="text-[#5C5448]">{t.material}</dt>
                  <dd className="text-right text-[#1A1713]">{product.materials || 'Fine Gold'}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#ECE5D7] pb-2">
                  <dt className="text-[#5C5448]">{t.purity}</dt>
                  <dd className="text-right font-mono text-[#1A1713]">{product.purity}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#ECE5D7] pb-2">
                  <dt className="text-[#5C5448]">{t.dimensions}</dt>
                  <dd className="text-right text-[#1A1713]">{product.dimensions || 'Customisable'}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#ECE5D7] pb-2">
                  <dt className="text-[#5C5448]">{t.weight}</dt>
                  <dd className="text-right font-mono text-[#1A1713]">
                    {product.weightGrams ? `${product.weightGrams} g` : 'Confirmed at consultation'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#ECE5D7] pb-2">
                  <dt className="text-[#5C5448]">{t.tone}</dt>
                  <dd className="text-right text-[#1A1713]">{product.color}</dd>
                </div>
                {product.specifications?.map((spec) => (
                  <div key={spec.label} className="flex justify-between gap-4 border-b border-[#ECE5D7] pb-2">
                    <dt className="text-[#5C5448]">{spec.label}</dt>
                    <dd className="text-right text-[#1A1713]">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>

        {/* Related Pieces */}
        {related.length > 0 && (
          <section className="mt-24 pt-14 border-t border-[#E4DDD0]">
            <h2 className="font-serif text-3xl md:text-4xl text-[#1A1713] mb-8">{t.relatedPieces}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {related.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  lang={lang}
                  isWishlisted={wishlist.includes(item.id)}
                  onToggleWishlist={onToggleWishlist}
                  onOpenProduct={(s) => onNavigate(`/product/${s}`)}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Lightbox Viewer */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Full screen image viewer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_APPLE }}
            className="fixed inset-0 z-50 bg-[#0C0B09]/95 flex items-center justify-center p-4"
          >
            <button
              type="button"
              aria-label="Close full-screen viewer"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-5 right-5 w-11 h-11 rounded-full bg-[#1E1B16] text-[#F5F1E8] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="max-w-5xl w-full aspect-[4/3]">
              <SmartImage
                src={images[activeImg]}
                alt={title}
                containerClassName="w-full h-full bg-transparent flex items-center justify-center"
                className="max-w-full max-h-full object-contain"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
