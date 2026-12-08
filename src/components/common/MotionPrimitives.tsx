import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

export const EASE_ORGANIC = [0.22, 1, 0.36, 1] as const;

export const TabContentTransition: React.FC<{
  tabKey: string;
  children: React.ReactNode;
  className?: string;
}> = ({ tabKey, children, className }) => (
  <AnimatePresence mode="wait" initial={false}>
    <motion.div
      key={tabKey}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: EASE_ORGANIC }}
      className={className}
    >
      {children}
    </motion.div>
  </AnimatePresence>
);
