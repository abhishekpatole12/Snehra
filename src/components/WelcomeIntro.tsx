import { useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { EASE_APPLE } from '../lib/motion.ts';

interface WelcomeIntroProps {
  visible: boolean;
  onComplete: () => void;
}

export function WelcomeIntro({ visible, onComplete }: WelcomeIntroProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!visible) return;
    if (prefersReduced) {
      onComplete();
      return;
    }
    const timer = window.setTimeout(() => {
      onComplete();
    }, 1350);
    return () => window.clearTimeout(timer);
  }, [visible, prefersReduced, onComplete]);

  if (prefersReduced) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="SNEHRA welcome sequence"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: EASE_APPLE }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0C0B09] text-[#F5F1E8]"
        >
          <motion.svg
            viewBox="0 0 64 64"
            fill="none"
            className="w-16 h-16 mb-6"
            aria-hidden="true"
          >
            <motion.path
              d="M32 6L56 32L32 58L8 32L32 6Z"
              stroke="#C6A15B"
              strokeWidth="1.3"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.72, ease: EASE_APPLE }}
            />
            <motion.path
              d="M32 16L46 32L32 48L18 32L32 16Z"
              stroke="#DCC082"
              strokeWidth="0.9"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.7 }}
              transition={{ duration: 0.65, delay: 0.16, ease: EASE_APPLE }}
            />
            <motion.path
              d="M32 23C35 27.5 37.5 30 42 32C37.5 34 35 36.5 32 41C29 36.5 26.5 34 22 32C26.5 30 29 27.5 32 23Z"
              stroke="#C6A15B"
              strokeWidth="1.15"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.55, delay: 0.25, ease: EASE_APPLE }}
            />
          </motion.svg>

          <motion.span
            initial={{ opacity: 0, y: 12, letterSpacing: '0.45em' }}
            animate={{ opacity: 1, y: 0, letterSpacing: '0.32em' }}
            transition={{ duration: 0.65, delay: 0.28, ease: EASE_APPLE }}
            className="font-serif text-3xl md:text-4xl font-medium text-[#F5F1E8] pl-[0.32em]"
          >
            SNEHRA
          </motion.span>
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.7 }}
            transition={{ duration: 0.5, delay: 0.52, ease: EASE_APPLE }}
            className="mt-2 text-[11px] tracking-[0.22em] text-[#C6A15B]"
          >
            Pune · Fine Gold Jewellery
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
