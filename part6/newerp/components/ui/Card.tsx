"use client";

import React from "react";
import { motion, HTMLMotionProps } from "framer-motion";

interface CardProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
  className?: string;
  gradient?: boolean;
  glowOnHover?: boolean;
  blur?: boolean;
}

export function Card({
  children,
  className = "",
  gradient = false,
  glowOnHover = true,
  blur = true,
  ...props
}: CardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      whileHover={glowOnHover ? { y: -4 } : {}}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className={`relative rounded-2xl md:rounded-3xl border border-white/10 p-6 md:p-8 overflow-hidden transition-all duration-300 ${
        blur ? "glass-card" : "bg-slate-900/80"
      } ${
        glowOnHover ? "hover:border-indigo-500/30 hover:shadow-[0_0_40px_rgba(99,102,241,0.15)]" : ""
      } ${className}`}
      {...props}
    >
      {gradient && (
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-gradient-to-br from-indigo-500/20 via-purple-500/10 to-transparent rounded-full blur-2xl pointer-events-none" />
      )}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}
