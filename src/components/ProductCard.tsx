import { motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { SmartImage } from './SmartImage.tsx';
import { formatInr, SPRING_SNAPPY } from '../lib/motion.ts';
import { copy } from '../lib/i18n.ts';
import type { Language, PublicProduct } from '../types/snehra.ts';

interface ProductCardProps {
  product: PublicProduct;
  lang: Language;
  isWishlisted: boolean;
  onToggleWishlist: (id: number) => void;
  onOpenProduct: (slug: string) => void;
}

export function ProductCard({
  product,
  lang,
  isWishlisted,
  onToggleWishlist,
  onOpenProduct,
}: ProductCardProps) {
  const t = copy[lang];
  const title = lang === 'mr' && product.nameMr ? product.nameMr : product.nameEn;
  const cat = lang === 'mr' && product.categoryNameMr ? product.categoryNameMr : product.categoryNameEn;
  const formattedPrice = formatInr(product.basePriceInr);

  return (
    <motion.article
      layout
      whileHover={{ y: -3 }}
      transition={SPRING_SNAPPY}
      className="group flex flex-col bg-[#FAF7F2] rounded-xl overflow-hidden border border-[#E4DDD0] hover:border-[#C6A15B]/60 transition-colors"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#ECE5D7]">
        <button
          type="button"
          onClick={() => onOpenProduct(product.slug)}
          className="block w-full h-full cursor-pointer text-left"
          aria-label={`View ${title}`}
        >
          <SmartImage
            src={product.images?.[0] ?? ''}
            alt={title}
            containerClassName="w-full h-full"
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? `Remove ${title} from wishlist` : `Save ${title} to wishlist`}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#FAF7F2]/90 backdrop-blur-sm flex items-center justify-center text-[#1A1713] hover:text-[#846429] transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#846429] text-[#846429]' : ''}`} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onOpenProduct(product.slug)}
        className="flex flex-col flex-1 p-5 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2 text-xs text-[#5C5448]">
          <span className="truncate">{cat}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{product.purity}</span>
        </div>
        <h3 className="mt-1.5 font-serif text-xl font-medium text-[#1A1713] leading-snug group-hover:text-[#846429] transition-colors">
          {title}
        </h3>
        <div className="mt-auto pt-4 flex items-baseline justify-between gap-3 border-t border-[#E9E2D5]">
          <span className="text-sm font-medium text-[#1A1713] tabular-nums">
            {formattedPrice || t.priceOnEnquiry}
          </span>
          <span className="text-xs text-[#5C5448]">{product.availability}</span>
        </div>
      </button>
    </motion.article>
  );
}
