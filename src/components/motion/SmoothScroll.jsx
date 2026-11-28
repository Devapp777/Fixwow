import { useEffect } from 'react';
import { cancelFrame, frame } from 'motion/react';
import { setLenis } from './motionState';

/**
 * Lenis smooth wheel scrolling, driven from motion's frame loop so motion's
 * useScroll / useTransform read the same scroll position on the same frame.
 * Skipped for reduced motion and coarse (touch) pointers, where native scroll is better.
 * Lenis is code-split and loaded after first paint.
 */
export default function SmoothScroll() {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce), (pointer: coarse)');
    if (mq.matches) return;
    let cancelled = false;
    let raf;
    let observer;
    let instance;

    import('lenis').then(({ default: Lenis }) => {
      if (cancelled) return;
      const lenis = new Lenis({
        lerp: 0.11,
        wheelMultiplier: 1,
        allowNestedScroll: true,
        anchors: { offset: -80 },
        // Dialogs, drawers and menus keep native scrolling.
        prevent: (node) => !!node.closest?.('[role="dialog"], [aria-modal="true"], .drawer, .bk, [data-lenis-prevent]'),
      });
      setLenis(lenis);
      instance = lenis;
      raf = (data) => lenis.raf(data.timestamp);
      frame.update(raf, true);
      // Modals lock body scroll via inline overflow:hidden. Mirror that into Lenis.
      observer = new MutationObserver(() => {
        if (document.body.style.overflow === 'hidden') lenis.stop();
        else lenis.start();
      });
      observer.observe(document.body, { attributes: true, attributeFilter: ['style'] });
    });

    return () => {
      cancelled = true;
      if (raf) cancelFrame(raf);
      observer?.disconnect();
      instance?.destroy();
      setLenis(null);
    };
  }, []);

  return null;
}
