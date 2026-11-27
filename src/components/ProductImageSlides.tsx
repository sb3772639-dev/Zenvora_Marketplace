import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { resolveProductImageByName } from '../assets/catalogImages';
import { safeUrl } from '../lib/formatters';
import { ProductImage } from './ProductImage';

interface ProductImageSlidesProps {
  images: string[];
  alt: string;
  categoryName?: string;
  variant?: 'card' | 'gallery';
  autoPlay?: boolean;
  intervalMs?: number;
  selectedIndex?: number;
  onIndexChange?: (index: number) => void;
  onImageClick?: () => void;
  className?: string;
}

export function ProductImageSlides({
  images,
  alt,
  categoryName,
  variant = 'card',
  autoPlay = true,
  intervalMs = 3400,
  selectedIndex,
  onIndexChange,
  onImageClick,
  className = '',
}: ProductImageSlidesProps) {
  const normalizedSlides = useMemo(() => {
    const valid = images
      .map((src) => safeUrl(src))
      .filter((src): src is string => Boolean(src));
    if (valid.length > 0) return valid;
    const fallback = resolveProductImageByName(alt, categoryName);
    return fallback ? [fallback] : [];
  }, [images, alt, categoryName]);

  const [internalIndex, setInternalIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [userPlaying, setUserPlaying] = useState(autoPlay);
  const touchStartX = useRef<number | null>(null);

  const isControlled = typeof selectedIndex === 'number';
  const rawIdx = isControlled ? selectedIndex : internalIndex;
  const activeIdx =
    normalizedSlides.length > 0 ? ((rawIdx % normalizedSlides.length) + normalizedSlides.length) % normalizedSlides.length : 0;

  useEffect(() => {
    if (!isControlled) {
      setInternalIndex(0);
    }
  }, [normalizedSlides.length, alt, isControlled]);

  function goTo(nextIdx: number) {
    if (normalizedSlides.length <= 1) return;
    const wrapped = ((nextIdx % normalizedSlides.length) + normalizedSlides.length) % normalizedSlides.length;
    if (!isControlled) {
      setInternalIndex(wrapped);
    }
    onIndexChange?.(wrapped);
  }

  useEffect(() => {
    if (normalizedSlides.length <= 1 || paused || !userPlaying) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      goTo(activeIdx + 1);
    }, intervalMs);
    return () => window.clearInterval(timer);
  });

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || normalizedSlides.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX !== 'number') return;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 36) {
      goTo(delta < 0 ? activeIdx + 1 : activeIdx - 1);
    }
  }

  if (normalizedSlides.length === 0) {
    return (
      <div className={`w-full h-full ${className}`}>
        <ProductImage src={undefined} alt={alt} categoryName={categoryName} className="w-full h-full object-cover" />
      </div>
    );
  }

  const hasMultiple = normalizedSlides.length > 1;

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none group/slides ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      tabIndex={variant === 'gallery' && hasMultiple ? 0 : undefined}
      onKeyDown={(e) => {
        if (variant !== 'gallery' || !hasMultiple) return;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goTo(activeIdx - 1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          goTo(activeIdx + 1);
        }
      }}
    >
      {/* Horizontal Slide Track */}
      <div
        className="flex w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
        style={{ transform: `translate3d(-${activeIdx * 100}%, 0, 0)` }}
      >
        {normalizedSlides.map((src, idx) => (
          <div
            key={`${src}-${idx}`}
            onClick={onImageClick}
            className={`w-full h-full shrink-0 ${onImageClick ? 'cursor-pointer' : ''}`}
          >
            <ProductImage
              src={src}
              alt={`${alt} — Slide ${idx + 1}`}
              categoryName={categoryName}
              className={`w-full h-full object-cover ${
                variant === 'card' ? 'transition-transform duration-300 group-hover/slides:scale-[1.02]' : ''
              }`}
            />
          </div>
        ))}
      </div>

      {/* Prev / Next Controls */}
      {hasMultiple && (
        <>
          <button
            type="button"
            aria-label="Previous slide"
            onClick={(e) => {
              e.stopPropagation();
              goTo(activeIdx - 1);
            }}
            className={`absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-[#FFFDF7]/90 border border-[#E6D9B8] text-[#1E291F] hover:bg-[#4D694E] hover:text-[#FFF3D5] hover:border-[#4D694E] shadow-sm flex items-center justify-center transition-all ${
              variant === 'gallery'
                ? 'w-9 h-9 opacity-90 sm:opacity-0 sm:group-hover/slides:opacity-100'
                : 'w-7 h-7 opacity-85 sm:opacity-0 sm:group-hover/slides:opacity-100'
            }`}
          >
            <ChevronLeft className={variant === 'gallery' ? 'w-5 h-5' : 'w-4 h-4'} />
          </button>

          <button
            type="button"
            aria-label="Next slide"
            onClick={(e) => {
              e.stopPropagation();
              goTo(activeIdx + 1);
            }}
            className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-[#FFFDF7]/90 border border-[#E6D9B8] text-[#1E291F] hover:bg-[#4D694E] hover:text-[#FFF3D5] hover:border-[#4D694E] shadow-sm flex items-center justify-center transition-all ${
              variant === 'gallery'
                ? 'w-9 h-9 opacity-90 sm:opacity-0 sm:group-hover/slides:opacity-100'
                : 'w-7 h-7 opacity-85 sm:opacity-0 sm:group-hover/slides:opacity-100'
            }`}
          >
            <ChevronRight className={variant === 'gallery' ? 'w-5 h-5' : 'w-4 h-4'} />
          </button>

          {/* Bottom Slide Dots */}
          <div
            className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#1E291F]/55 backdrop-blur-xs"
            onClick={(e) => e.stopPropagation()}
          >
            {normalizedSlides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Go to slide ${idx + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  goTo(idx);
                }}
                className={`h-1.5 rounded-full transition-all ${
                  activeIdx === idx ? 'w-4 bg-[#FFF3D5]' : 'w-1.5 bg-[#FFF3D5]/55 hover:bg-[#FFF3D5]/85'
                }`}
              />
            ))}
          </div>

          {/* Slide Counter & Optional Auto-Play Toggle in Gallery */}
          <div
            className={`absolute bottom-2.5 right-2.5 flex items-center gap-1.5 ${
              variant === 'gallery' ? '' : 'pointer-events-none'
            }`}
          >
            {variant === 'gallery' && (
              <button
                type="button"
                aria-label={userPlaying ? 'Pause slideshow' : 'Play slideshow'}
                onClick={(e) => {
                  e.stopPropagation();
                  setUserPlaying((p) => !p);
                }}
                className="w-7 h-7 rounded-full bg-[#1E291F]/65 text-[#FFF3D5] hover:bg-[#4D694E] flex items-center justify-center transition-colors"
              >
                {userPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
            )}
            <span className="px-2 py-0.5 rounded-md bg-[#1E291F]/65 text-[#FFF3D5] text-[11px] font-medium tabular-nums">
              {activeIdx + 1} / {normalizedSlides.length}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
