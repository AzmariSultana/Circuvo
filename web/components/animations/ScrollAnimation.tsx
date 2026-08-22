"use client";

import { motion, useReducedMotion, HTMLMotionProps, Variants } from "framer-motion";
import { ReactNode } from "react";

interface Props extends HTMLMotionProps<"div"> {
  children: ReactNode;
  className?: string;
  delay?: number;
  type?: "fade-up" | "fade-in" | "slide-up" | "fade-left" | "fade-right";
  staggerChildren?: boolean;
  triggerOnMount?: boolean;
}

export function ScrollAnimation({ children, className, delay = 0, type = "fade-up", staggerChildren = false, triggerOnMount = false, ...rest }: Props) {
  const shouldReduceMotion = useReducedMotion();

  const baseVariants: Variants = {
    hidden: {
      opacity: 0,
      y: shouldReduceMotion ? 0 : type === "fade-up" ? 30 : type === "slide-up" ? 50 : 0,
      x: shouldReduceMotion ? 0 : type === "fade-left" ? 30 : type === "fade-right" ? -30 : 0
    },
    visible: {
      opacity: 1,
      y: 0,
      x: 0,
      transition: {
        duration: 0.6,
        ease: "easeOut",
        delay,
        ...(staggerChildren && { staggerChildren: 0.1, delayChildren: delay })
      }
    }
  };

  return (
    <motion.div
      className={className}
      initial={triggerOnMount ? false : "hidden"}
      {...(triggerOnMount ? { animate: "visible" } : { whileInView: "visible", viewport: { once: true, margin: "-10px" } })}
      variants={baseVariants}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function ScrollAnimationChild({ children, className, type = "fade-up", ...rest }: Props) {
  const shouldReduceMotion = useReducedMotion();

  const childVariants: Variants = {
    hidden: {
      opacity: 0,
      y: shouldReduceMotion ? 0 : type === "fade-up" ? 30 : type === "slide-up" ? 50 : 0,
      x: shouldReduceMotion ? 0 : type === "fade-left" ? 30 : type === "fade-right" ? -30 : 0
    },
    visible: {
      opacity: 1,
      y: 0,
      x: 0,
      transition: {
        duration: 0.6,
        ease: "easeOut"
      }
    }
  };

  return (
    <motion.div className={className} variants={childVariants} {...rest}>
      {children}
    </motion.div>
  );
}
