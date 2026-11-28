import { useState, useEffect, useRef, useCallback } from 'react';

export function useAutoScroll(defaultSpeed = 1.0) {
  const [isScrolling, setIsScrolling] = useState(false);
  const [speed, setSpeed] = useState(defaultSpeed); // 0.7x, 1.0x, 1.5x
  const scrollIntervalRef = useRef<number | null>(null);

  const stopScrolling = useCallback(() => {
    if (scrollIntervalRef.current) {
      clearInterval(scrollIntervalRef.current);
      scrollIntervalRef.current = null;
    }
    setIsScrolling(false);
  }, []);

  const startScrolling = useCallback(() => {
    stopScrolling();
    setIsScrolling(true);

    const stepMs = 30;
    const pixelsPerStep = (speed * 25 * stepMs) / 1000;

    scrollIntervalRef.current = window.setInterval(() => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (window.scrollY >= maxScroll - 5) {
        stopScrolling();
        return;
      }
      window.scrollBy({ top: pixelsPerStep, behavior: 'auto' });
    }, stepMs);
  }, [speed, stopScrolling]);

  const toggleScrolling = useCallback(() => {
    if (isScrolling) {
      stopScrolling();
    } else {
      startScrolling();
    }
  }, [isScrolling, startScrolling, stopScrolling]);

  // #18 Pause on interaction: immediately yield when singer touches or scrolls lyrics
  useEffect(() => {
    if (!isScrolling) return;

    const handleUserInteraction = (e: Event) => {
      const target = e.target as HTMLElement | null;
      // Ignore taps on header/footer dock controls so user can adjust speed/font while scrolling
      if (target && (target.closest('footer') || target.closest('header'))) {
        return;
      }
      stopScrolling();
    };

    window.addEventListener('wheel', handleUserInteraction, { passive: true });
    window.addEventListener('touchstart', handleUserInteraction, { passive: true });

    return () => {
      window.removeEventListener('wheel', handleUserInteraction);
      window.removeEventListener('touchstart', handleUserInteraction);
    };
  }, [isScrolling, stopScrolling]);

  // Clean up on unmount or speed change
  useEffect(() => {
    if (isScrolling) {
      startScrolling();
    }
    return () => {
      if (scrollIntervalRef.current) {
        clearInterval(scrollIntervalRef.current);
      }
    };
  }, [speed]);

  return { isScrolling, speed, setSpeed, toggleScrolling, stopScrolling };
}
