"use client";

// Optimized motion components with dynamic import
import dynamic from 'next/dynamic';
import { motion as framerMotion, AnimatePresence as FramerAnimatePresence } from 'framer-motion';

// Export motion components for critical above-the-fold content
export const motion = framerMotion;
export const AnimatePresence = FramerAnimatePresence;

// For non-critical animations, use these lazy-loaded versions
export const LazyMotion = dynamic(
  () => import('framer-motion').then(mod => ({ default: mod.LazyMotion })),
  { ssr: false }
);

export const domAnimation = dynamic(
  () => import('framer-motion').then(mod => ({ default: mod.domAnimation })),
  { ssr: false }
);
