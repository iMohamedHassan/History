import { useEffect, useRef, useState, type ReactNode } from 'react';

type RevealVariant = 'fade-up' | 'fade-in' | 'scale-in' | 'slide-start';

interface ScrollRevealProps {
  children: ReactNode;
  variant?: RevealVariant;
  delayMs?: number;
  className?: string;
  once?: boolean;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Lightweight GPU-only scroll reveal powered by IntersectionObserver.
 * Respects prefers-reduced-motion and falls back to immediately visible if unsupported.
 */
export function ScrollReveal({
  children,
  variant = 'fade-up',
  delayMs = 0,
  className = '',
  once = true,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return prefersReducedMotion() || typeof IntersectionObserver === 'undefined';
  });

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) observer.unobserve(node);
          } else if (!once) {
            setVisible(false);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [once, visible]);

  return (
    <div
      ref={ref}
      style={delayMs > 0 && !visible ? { transitionDelay: `${delayMs}ms` } : delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`scroll-reveal scroll-reveal-${variant} ${visible ? 'scroll-reveal-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Slim fixed top progress bar tracking reading progress through long visual lessons.
 */
export function ReadingProgressBar({ label = 'تقدم قراءة الدرس' }: { label?: string }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const scrollHeight = doc.scrollHeight - window.innerHeight;
      if (scrollHeight <= 0) {
        setProgress(0);
        return;
      }
      const next = Math.min(100, Math.max(0, Math.round((scrollTop / scrollHeight) * 100)));
      setProgress(next);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className="no-print fixed top-16 inset-x-0 z-30 h-1 bg-slate-200/70 dark:bg-slate-800/80 pointer-events-none"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress}
    >
      <div
        className="h-full bg-gradient-to-l from-[#134e5e] via-[#1f7185] to-[#b5652b] transition-[width] duration-150 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
