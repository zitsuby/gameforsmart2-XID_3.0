import React, { useCallback, useEffect, useRef } from 'react';

// Easing curves inspired by GradualBlur component
const CURVE_FUNCTIONS: Record<string, (t: number) => number> = {
  linear: (t) => t,
  bezier: (t) => t * t * (3 - 2 * t), // Same as GradualBlur smooth preset
  'ease-in': (t) => t * t,
  'ease-out': (t) => 1 - Math.pow(1 - t, 2),
  'ease-in-out': (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  elastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
  bounce: (t) => {
    if (t < 1 / 2.75) return 7.5625 * t * t;
    if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
    if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
    return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
  }
};

interface SmoothScrollOptions {
  duration?: number;
  easing?: keyof typeof CURVE_FUNCTIONS;
  offset?: number;
  behavior?: 'auto' | 'smooth';
  block?: 'start' | 'center' | 'end' | 'nearest';
  inline?: 'start' | 'center' | 'end' | 'nearest';
}

interface SmoothScrollHook {
  scrollTo: (target: string | Element, options?: SmoothScrollOptions) => Promise<void>;
  scrollToTop: (options?: SmoothScrollOptions) => Promise<void>;
  scrollToBottom: (options?: SmoothScrollOptions) => Promise<void>;
  isScrolling: boolean;
}

export function useSmoothScroll(): SmoothScrollHook {
  const isScrollingRef = useRef(false);
  const animationFrameRef = useRef<number>();

  const smoothScrollTo = useCallback(
    (targetPosition: number, options: SmoothScrollOptions = {}): Promise<void> => {
      return new Promise((resolve) => {
        const {
          duration = 800, // Default from GradualBlur
          easing = 'bezier', // Same as GradualBlur smooth preset
          offset = 0
        } = options;

        const startPosition = window.pageYOffset;
        const distance = targetPosition - startPosition - offset;
        const startTime = performance.now();
        
        if (Math.abs(distance) < 1) {
          resolve();
          return;
        }

        isScrollingRef.current = true;
        const easingFunction = CURVE_FUNCTIONS[easing] || CURVE_FUNCTIONS.bezier;

        const animateScroll = (currentTime: number) => {
          const elapsed = currentTime - startTime;
          const progress = Math.min(elapsed / duration, 1);
          
          // Apply easing curve
          const easedProgress = easingFunction(progress);
          const currentPosition = startPosition + (distance * easedProgress);
          
          window.scrollTo(0, currentPosition);

          if (progress < 1) {
            animationFrameRef.current = requestAnimationFrame(animateScroll);
          } else {
            isScrollingRef.current = false;
            resolve();
          }
        };

        animationFrameRef.current = requestAnimationFrame(animateScroll);
      });
    },
    []
  );

  const scrollTo = useCallback(
    async (target: string | Element, options: SmoothScrollOptions = {}): Promise<void> => {
      let element: Element | null = null;

      if (typeof target === 'string') {
        // Try to find element by ID first, then by selector
        element = document.getElementById(target.replace('#', '')) || 
                 document.querySelector(target);
      } else {
        element = target;
      }

      if (!element) {
        console.warn(`Element not found: ${target}`);
        return;
      }

      const rect = element.getBoundingClientRect();
      const targetPosition = window.pageYOffset + rect.top;

      return smoothScrollTo(targetPosition, options);
    },
    [smoothScrollTo]
  );

  const scrollToTop = useCallback(
    (options: SmoothScrollOptions = {}): Promise<void> => {
      return smoothScrollTo(0, options);
    },
    [smoothScrollTo]
  );

  const scrollToBottom = useCallback(
    (options: SmoothScrollOptions = {}): Promise<void> => {
      const targetPosition = document.documentElement.scrollHeight - window.innerHeight;
      return smoothScrollTo(targetPosition, options);
    },
    [smoothScrollTo]
  );

  // Cleanup animation frame on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return {
    scrollTo,
    scrollToTop,
    scrollToBottom,
    isScrolling: isScrollingRef.current
  };
}

// Higher-order component for smooth scroll navigation
export function withSmoothScroll<T extends object>(
  Component: React.ComponentType<T>
): React.ComponentType<T> {
  return function SmoothScrollWrapper(props: T) {
    const { scrollTo } = useSmoothScroll();

    useEffect(() => {
      const handleLinkClick = (e: Event) => {
        const target = e.target as HTMLAnchorElement;
        if (target.tagName === 'A' && target.hash) {
          e.preventDefault();
          scrollTo(target.hash, {
            duration: 800,
            easing: 'bezier',
            offset: 100 // Account for fixed header
          });
        }
      };

      document.addEventListener('click', handleLinkClick);
      return () => document.removeEventListener('click', handleLinkClick);
    }, [scrollTo]);

    return React.createElement(Component, props);
  };
}

// Hook for scroll animations with intersection observer (like GradualBlur)
export function useScrollAnimation(options: {
  threshold?: number;
  rootMargin?: string;
  triggerOnce?: boolean;
} = {}) {
  const { threshold = 0.1, rootMargin = '0px', triggerOnce = true } = options;
  const elementRef = useRef<HTMLElement>(null);
  const observerRef = useRef<IntersectionObserver>();

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          element.classList.add('animate-in');
          element.classList.remove('animate-out');
          
          if (triggerOnce) {
            observerRef.current?.unobserve(element);
          }
        } else if (!triggerOnce) {
          element.classList.add('animate-out');
          element.classList.remove('animate-in');
        }
      },
      { threshold, rootMargin }
    );

    observerRef.current.observe(element);

    return () => {
      observerRef.current?.disconnect();
    };
  }, [threshold, rootMargin, triggerOnce]);

  return elementRef;
}
