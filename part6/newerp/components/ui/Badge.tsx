"use client";

import React from "react";
import { motion } from "framer-motion";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "primary" | "emerald" | "purple" | "amber" | "sky" | "outline";
  icon?: React.ReactNode;
  className?: string;
  animate?: boolean;
}

export function Badge({
  children,
  variant = "primary",
  icon,
  className = "",
  animate = true
}: BadgeProps) {
  const variantStyles = {
    primary: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.15)]",
    emerald: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.15)]",
    purple: "bg-purple-500/10 text-purple-400 border-purple-500/20 shadow-[0_0_15px_rgba(168,85,247,0.15)]",
    amber: "bg-amber-500/10 text-amber-400 border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.15)]",
    sky: "bg-sky-500/10 text-sky-400 border-sky-500/20 shadow-[0_0_15px_rgba(14,165,233,0.15)]",
    outline: "bg-slate-800/40 text-slate-300 border-white/10"
  };

  const Component = animate ? motion.div : "div";

  return (
    <Component
      {...(animate ? { whileHover: { scale: 1.03 } } : {})}
      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide border backdrop-blur-md transition-all ${variantStyles[variant]} ${className}`}
    >
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2 w-2 bg-current"></span>
      </span>
      {icon && <span className="text-current">{icon}</span>}
      <span>{children}</span>
    </Component>
  );
}
