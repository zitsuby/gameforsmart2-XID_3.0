"use client";

import { useEffect } from 'react';

export function LazyCSSLoader({ href, id }: { href: string; id: string }) {
  useEffect(() => {
    // Check if CSS already loaded
    if (document.getElementById(id)) {
      return;
    }

    // Use requestIdleCallback for better performance
    const loadCSS = () => {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = href;
      link.media = 'print'; // Load with low priority
      
      // Switch to all media types once loaded
      link.onload = function() {
        link.media = 'all';
      };
      
      document.head.appendChild(link);
    };

    // Use requestIdleCallback or fallback to setTimeout
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(loadCSS);
    } else {
      setTimeout(loadCSS, 1);
    }
  }, [href, id]);

  return null;
}
