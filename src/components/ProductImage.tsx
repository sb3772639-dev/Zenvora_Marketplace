import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { resolveProductImageByName } from '../assets/catalogImages';
import { safeUrl } from '../lib/formatters';

interface ProductImageProps {
  src?: string;
  alt: string;
  categoryName?: string;
  className?: string;
}

export function ProductImage({ src, alt, categoryName, className = '' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const rawValid = safeUrl(src);
  const resolvedSrc = !rawValid || failed ? resolveProductImageByName(alt, categoryName) : rawValid;

  if (!resolvedSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#FFF8E6] to-[#EFE4C6] text-[#475648] p-4 text-center ${className}`}
      >
        <Package className="w-8 h-8 mb-2 text-[#4D694E]" />
        <span className="text-xs font-medium line-clamp-2 max-w-[16ch]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (!failed) setFailed(true);
      }}
      className={className}
    />
  );
}
