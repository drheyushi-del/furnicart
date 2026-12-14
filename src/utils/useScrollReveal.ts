import { useEffect } from 'react';

/**
 * Lightweight shared IntersectionObserver hook that reveals `.reveal-up` elements
 * once as they enter the viewport using compositor-only transform/opacity transitions.
 */
export function useScrollReveal(activeKey: string) {
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.reveal-up'));
    if (nodes.length === 0) return;

    if (
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      for (const node of nodes) {
        node.classList.add('is-visible');
      }
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
    );

    for (const node of nodes) {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        node.classList.add('is-visible');
      } else {
        observer.observe(node);
      }
    }

    return () => observer.disconnect();
  }, [activeKey]);
}
