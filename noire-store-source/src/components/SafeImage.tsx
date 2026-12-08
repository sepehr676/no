import React, { useState } from 'react';
import { Gem } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  loading = 'lazy',
}: SafeImageProps) {
  const [errored, setErrored] = useState(false);

  if (!src || errored) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full bg-gradient-to-br from-[#F2EFE9] via-[#FAF8F5] to-[#E5DFD5] flex flex-col items-center justify-center p-4 text-center select-none"
      >
        <Gem className="w-6 h-6 text-[#B5945B] mb-2" strokeWidth={1.5} />
        <span className="font-editorial text-xs tracking-widest text-[#78716C]">NOIRÉ</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
}
