import { useEffect, useRef, useCallback } from 'react';

interface LerpScrollOptions {
  smoothness?: 'light' | 'medium' | 'heavy' | 'ultra';
  enabled?: boolean;
  momentum?: boolean;
  elasticity?: number;
}

// Smoothness levels dengan nilai lerp yang berbeda
const SMOOTHNESS_VALUES = {
  light: 0.1,    // Cepat, sedikit smooth
  medium: 0.08,  // Medium smooth
  heavy: 0.06,   // Sangat smooth
  ultra: 0.04    // Ultra smooth, seperti ilusi pelan
};

export function useLerpScroll(options: LerpScrollOptions = {}) {
  const {
    smoothness = 'medium',
    enabled = true,
    momentum = true,
    elasticity = 0.1
  } = options;

  const scrollTargetRef = useRef(0);
  const currentScrollRef = useRef(0);
  const requestIdRef = useRef<number>();
  const velocityRef = useRef(0);
  const isScrollingRef = useRef(false);
  const lastTimeRef = useRef(0);

  const lerp = useCallback((start: number, end: number, factor: number) => {
    return start + (end - start) * factor;
  }, []);

  const updateScroll = useCallback(() => {
    if (!enabled) return;

    const currentTime = performance.now();
    const deltaTime = currentTime - lastTimeRef.current;
    lastTimeRef.current = currentTime;

    const targetScroll = scrollTargetRef.current;
    const currentScroll = currentScrollRef.current;
    const lerpFactor = SMOOTHNESS_VALUES[smoothness];
    
    // Linear interpolation untuk smooth scrolling
    const newScroll = lerp(currentScroll, targetScroll, lerpFactor);
    
    // Momentum effect
    if (momentum) {
      const velocity = (newScroll - currentScroll) / Math.max(deltaTime, 1);
      velocityRef.current = lerp(velocityRef.current, velocity, 0.1);
    }

    currentScrollRef.current = newScroll;
    
    // Apply scroll ke window
    window.scrollTo(0, newScroll);

    // Cek jika masih perlu animasi
    const diff = Math.abs(targetScroll - newScroll);
    if (diff > 0.5) {
      isScrollingRef.current = true;
      requestIdRef.current = requestAnimationFrame(updateScroll);
    } else {
      isScrollingRef.current = false;
      // Snap ke target final
      window.scrollTo(0, targetScroll);
      currentScrollRef.current = targetScroll;
    }
  }, [enabled, smoothness, lerp, momentum]);

  const handleWheel = useCallback((e: WheelEvent) => {
    if (!enabled) return;
    
    e.preventDefault();
    
    // Tambahkan delta wheel ke target scroll
    const delta = e.deltaY;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    
    scrollTargetRef.current = Math.max(
      0, 
      Math.min(maxScroll, scrollTargetRef.current + delta)
    );

    // Start animation jika belum berjalan
    if (!isScrollingRef.current) {
      requestIdRef.current = requestAnimationFrame(updateScroll);
    }
  }, [enabled, updateScroll]);

  const handleTouchStart = useCallback((e: TouchEvent) => {
    if (!enabled) return;
    // Store initial touch position untuk mobile
  }, [enabled]);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (!enabled) return;
    e.preventDefault();
    // Implement touch scrolling dengan lerp
  }, [enabled]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!enabled) return;
    
    const scrollAmount = 100;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    
    switch (e.key) {
      case 'ArrowDown':
      case 'PageDown':
        e.preventDefault();
        scrollTargetRef.current = Math.min(maxScroll, scrollTargetRef.current + scrollAmount);
        break;
      case 'ArrowUp':
      case 'PageUp':
        e.preventDefault();
        scrollTargetRef.current = Math.max(0, scrollTargetRef.current - scrollAmount);
        break;
      case 'Home':
        e.preventDefault();
        scrollTargetRef.current = 0;
        break;
      case 'End':
        e.preventDefault();
        scrollTargetRef.current = maxScroll;
        break;
    }

    if (!isScrollingRef.current) {
      requestIdRef.current = requestAnimationFrame(updateScroll);
    }
  }, [enabled, updateScroll]);

  // Initialize scroll position
  useEffect(() => {
    if (!enabled) return;
    
    scrollTargetRef.current = window.pageYOffset;
    currentScrollRef.current = window.pageYOffset;
    lastTimeRef.current = performance.now();
  }, [enabled]);

  // Setup event listeners
  useEffect(() => {
    if (!enabled) return;

    // Disable default scroll behavior
    document.body.style.overflow = 'hidden';
    document.documentElement.style.scrollBehavior = 'auto';
    
    // Add event listeners
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('touchstart', handleTouchStart, { passive: false });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      // Restore default scroll behavior
      document.body.style.overflow = '';
      document.documentElement.style.scrollBehavior = '';
      
      // Remove event listeners
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      
      // Cancel animation frame
      if (requestIdRef.current) {
        cancelAnimationFrame(requestIdRef.current);
      }
    };
  }, [enabled, handleWheel, handleKeyDown, handleTouchStart, handleTouchMove]);

  // Scroll to function untuk navigasi programmatic
  const scrollTo = useCallback((targetY: number, smooth = true) => {
    if (!enabled) {
      window.scrollTo(0, targetY);
      return;
    }

    scrollTargetRef.current = Math.max(
      0, 
      Math.min(document.documentElement.scrollHeight - window.innerHeight, targetY)
    );

    if (smooth && !isScrollingRef.current) {
      requestIdRef.current = requestAnimationFrame(updateScroll);
    } else if (!smooth) {
      currentScrollRef.current = scrollTargetRef.current;
      window.scrollTo(0, scrollTargetRef.current);
    }
  }, [enabled, updateScroll]);

  return {
    scrollTo,
    isScrolling: isScrollingRef.current,
    currentScroll: currentScrollRef.current,
    targetScroll: scrollTargetRef.current
  };
}

// Hook untuk lerp scroll dengan preset konfigurasi
export function useAdvancedLerpScroll(options: LerpScrollOptions = {}) {
  return useLerpScroll({
    smoothness: 'ultra', // Default ultra smooth
    enabled: true,
    momentum: true,
    elasticity: 0.08,
    ...options
  });
}
