import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

type KineticTag = 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div';

interface KineticTextProps {
  as?: KineticTag;
  text: string;
  className?: string;
  italicWords?: string[];
  staggerMs?: number;
  baseDelayMs?: number;
  replayKey?: string;
  triggerOnView?: boolean;
}

function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function KineticText({
  as: Tag = 'p',
  text,
  className = '',
  italicWords = [],
  staggerMs = 46,
  baseDelayMs = 0,
  replayKey = 'default',
  triggerOnView = true,
}: KineticTextProps) {
  const hostRef = useRef<HTMLElement | null>(null);
  const [activated, setActivated] = useState(!triggerOnView);

  const italicSet = useMemo(
    () => new Set(italicWords.map((w) => normalizeWord(w)).filter(Boolean)),
    [italicWords]
  );

  const words = useMemo(
    () => text.trim().split(/\s+/).filter(Boolean),
    [text]
  );

  useEffect(() => {
    if (!triggerOnView) {
      setActivated(true);
      return;
    }

    const el = hostRef.current;
    if (!el || typeof window === 'undefined') {
      setActivated(true);
      return;
    }

    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    if (rect.top < vh * 0.96) {
      setActivated(true);
      return;
    }

    setActivated(false);

    if (!('IntersectionObserver' in window)) {
      setActivated(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setActivated(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08 }
    );

    observer.observe(el);
    const safetyTimer = window.setTimeout(() => setActivated(true), 900);

    return () => {
      window.clearTimeout(safetyTimer);
      observer.disconnect();
    };
  }, [triggerOnView, replayKey, text]);

  return (
    <Tag
      ref={hostRef as never}
      data-kinetic-text="true"
      aria-label={text}
      className={className}
    >
      {words.map((word, idx) => {
        const isItalic = italicSet.has(normalizeWord(word));
        const delayStyle = {
          '--zv-delay': `${baseDelayMs + idx * staggerMs}ms`,
        } as CSSProperties;

        return (
          <Fragment key={`${replayKey}-${idx}-${word}`}>
            {idx > 0 && ' '}
            {activated ? (
              <span
                style={delayStyle}
                className={`zv-word ${isItalic ? 'zv-word-italic' : ''}`}
              >
                {word}
              </span>
            ) : (
              <span className={`zv-word-pending ${isItalic ? 'zv-word-italic' : ''}`}>
                {word}
              </span>
            )}
          </Fragment>
        );
      })}
    </Tag>
  );
}
