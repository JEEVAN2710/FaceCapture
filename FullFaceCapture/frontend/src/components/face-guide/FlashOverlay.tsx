import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface FlashOverlayProps {
  isFlashing: boolean;
}

export const FlashOverlay: React.FC<FlashOverlayProps> = ({ isFlashing }) => {
  return (
    <AnimatePresence>
      {isFlashing && (
        <motion.div
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="fixed inset-0 z-50 bg-white pointer-events-none"
        />
      )}
    </AnimatePresence>
  );
};
