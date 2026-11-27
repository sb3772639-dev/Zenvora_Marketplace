import type { AppView, Category } from '../types/marketplace';

export type FontPreset = 'auto' | 'editorial' | 'modern';
export type FontScaleMode = 'auto' | 'compact' | 'large';
export type FontMotionMode = 'glide' | 'subtle' | 'off';

export interface FontAutomationConfig {
  preset: FontPreset;
  scale: FontScaleMode;
  motion: FontMotionMode;
}

const STORAGE_KEY = 'zenvora_font_automation_v1';

const PRECISION_VIEWS = new Set<AppView>([
  'checkout',
  'account',
  'seller-register',
  'seller-dashboard',
  'admin',
]);

export function loadFontAutomationConfig(): FontAutomationConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { preset: 'auto', scale: 'auto', motion: 'glide' };
    const parsed = JSON.parse(raw) as Partial<FontAutomationConfig>;
    const preset: FontPreset =
      parsed.preset === 'editorial' || parsed.preset === 'modern' || parsed.preset === 'auto'
        ? parsed.preset
        : 'auto';
    const scale: FontScaleMode =
      parsed.scale === 'compact' || parsed.scale === 'large' || parsed.scale === 'auto'
        ? parsed.scale
        : 'auto';
    const motion: FontMotionMode =
      parsed.motion === 'glide' || parsed.motion === 'subtle' || parsed.motion === 'off'
        ? parsed.motion
        : 'glide';
    return { preset, scale, motion };
  } catch {
    return { preset: 'auto', scale: 'auto', motion: 'glide' };
  }
}

export function saveFontAutomationConfig(config: FontAutomationConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function resolveEffectiveFontContext(
  preset: FontPreset,
  view: AppView
): 'editorial' | 'precision' {
  if (preset === 'editorial') return 'editorial';
  if (preset === 'modern') return 'precision';
  return PRECISION_VIEWS.has(view) ? 'precision' : 'editorial';
}

export function resolveCategoryFontAxis(
  categoryId: string,
  categories: Category[]
): 'organic' | 'crisp' {
  if (!categoryId || categoryId === 'all') return 'organic';
  const cat = categories.find((c) => c.id === categoryId);
  const slugOrName = `${cat?.slug || ''} ${cat?.name || ''} ${categoryId}`.toLowerCase();
  if (
    slugOrName.includes('electron') ||
    slugOrName.includes('tech') ||
    slugOrName.includes('gadget') ||
    slugOrName.includes('mobile')
  ) {
    return 'crisp';
  }
  return 'organic';
}

export function computeAutoFontScaleFactor(scaleMode: FontScaleMode): string {
  if (scaleMode === 'compact') return '0.94';
  if (scaleMode === 'large') return '1.07';
  if (typeof window === 'undefined') return '1';
  const width = window.innerWidth;
  if (width < 480) return '0.98';
  if (width >= 1440) return '1.03';
  return '1';
}

export function applyFontAutomationToDocument(params: {
  config: FontAutomationConfig;
  view: AppView;
  categoryId: string;
  categories: Category[];
}): {
  effectiveContext: 'editorial' | 'precision';
  effectiveAxis: 'organic' | 'crisp';
} {
  const effectiveContext = resolveEffectiveFontContext(params.config.preset, params.view);
  const effectiveAxis = resolveCategoryFontAxis(params.categoryId, params.categories);
  const scaleFactor = computeAutoFontScaleFactor(params.config.scale);

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.fontPreset = params.config.preset;
    root.dataset.fontContext = effectiveContext;
    root.dataset.fontAxis = effectiveAxis;
    root.dataset.fontScale = params.config.scale;
    root.dataset.fontMotion = params.config.motion;
    root.style.setProperty('--font-scale-factor', scaleFactor);
  }

  return { effectiveContext, effectiveAxis };
}

/**
 * Automatically observes headings, prose paragraphs, footer items, and kinetic blocks
 * across the entire website (including dynamically opened drawers, modals, tabs, and views)
 * and triggers a staggered gliding entrance without flickering already-visible elements.
 */
export function setupAutoTypographyMotion(
  container: HTMLElement | null,
  motionMode: FontMotionMode
): () => void {
  if (!container || typeof window === 'undefined') return () => {};

  const selector = 'h1, h2, h3, h4, p, footer li, [data-kinetic-block]';

  const getEligibleTargets = (): HTMLElement[] =>
    Array.from(container.querySelectorAll<HTMLElement>(selector)).filter((el) => {
      if (el.hasAttribute('data-kinetic-text') || el.closest('[data-kinetic-text]')) return false;
      if (el.closest('header') || el.closest('.animate-pulse')) return false;
      if (el.closest('button') && !el.hasAttribute('data-kinetic-block')) return false;
      return true;
    });

  if (
    motionMode === 'off' ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    getEligibleTargets().forEach((el) => {
      el.classList.remove('zv-auto-reveal');
      el.classList.add('zv-visible');
      el.dataset.zvSeen = '1';
    });
    return () => {};
  }

  let observer: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('zv-visible');
            observer?.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.04, rootMargin: '0px 0px -16px 0px' }
    );
  }

  const scanAndBind = () => {
    const viewportH = window.innerHeight || 800;
    const targets = getEligibleTargets();
    let batchIndex = 0;

    targets.forEach((el) => {
      if (el.dataset.zvSeen === '1') {
        const rect = el.getBoundingClientRect();
        if (!el.classList.contains('zv-visible') && rect.top < viewportH * 0.98 && rect.bottom > 0) {
          el.classList.add('zv-visible');
          observer?.unobserve(el);
        }
        return;
      }

      el.dataset.zvSeen = '1';
      el.classList.add('zv-auto-reveal');
      el.style.setProperty('--zv-auto-delay', `${Math.min(batchIndex * 32, 220)}ms`);
      batchIndex += 1;

      const rect = el.getBoundingClientRect();
      if (rect.top < viewportH * 0.96 && rect.bottom > 0) {
        window.requestAnimationFrame(() => {
          el.classList.add('zv-visible');
        });
      } else if (observer) {
        observer.observe(el);
      } else {
        el.classList.add('zv-visible');
      }
    });
  };

  scanAndBind();

  let mutationRaf = 0;
  const mutationObserver =
    'MutationObserver' in window
      ? new MutationObserver(() => {
          if (mutationRaf) window.cancelAnimationFrame(mutationRaf);
          mutationRaf = window.requestAnimationFrame(scanAndBind);
        })
      : null;

  mutationObserver?.observe(container, { childList: true, subtree: true });

  // Safety fallback so visible elements never stay hidden if layout shifts
  const safetyTimer = window.setInterval(() => {
    const viewportH = window.innerHeight || 800;
    container.querySelectorAll<HTMLElement>('.zv-auto-reveal:not(.zv-visible)').forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < viewportH * 0.98 && rect.bottom > 0) {
        el.classList.add('zv-visible');
        observer?.unobserve(el);
      }
    });
  }, 500);

  return () => {
    if (mutationRaf) window.cancelAnimationFrame(mutationRaf);
    window.clearInterval(safetyTimer);
    mutationObserver?.disconnect();
    observer?.disconnect();
  };
}
