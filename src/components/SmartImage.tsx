import { useState } from 'react';
import { BrandMark } from './BrandMark.tsx';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  loading?: 'eager' | 'lazy';
  priority?: boolean;
}

export function SmartImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'relative overflow-hidden bg-[#181511]',
  loading = 'lazy',
  priority = false,
}: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${containerClassName} flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1812] via-[#12100C] to-[#1F1A11] text-[#C6A15B]/70`}
        role="img"
        aria-label={alt}
      >
        <BrandMark className="w-10 h-10 mb-2 opacity-70" />
        <span className="text-[11px] tracking-[0.18em] text-[#AFA696]">SNEHRA</span>
      </div>
    );
  }

  return (
    <div className={containerClassName}>
      <img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : loading}
        decoding={priority ? 'sync' : 'async'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    </div>
  );
}
