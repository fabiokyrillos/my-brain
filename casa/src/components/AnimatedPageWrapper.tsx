import { motion } from "framer-motion";
import { ReactNode } from "react";

interface AnimatedPageWrapperProps {
  children: ReactNode;
  className?: string;
}

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
};

const pageTransition = {
  duration: 0.25,
  ease: [0.4, 0, 0.2, 1] as const,
};

export function AnimatedPageWrapper({ children, className }: AnimatedPageWrapperProps) {
  return (
    <motion.div
      className={className ?? "flex-1 w-full"}
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={pageTransition}
    >
      {children}
    </motion.div>
  );
}
