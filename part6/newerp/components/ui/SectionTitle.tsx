"use client";

import React from "react";
import { motion } from "framer-motion";
import { Badge } from "./Badge";

interface SectionTitleProps {
  badge?: string;
  badgeVariant?: "primary" | "emerald" | "purple" | "amber" | "sky" | "outline";
  title: string;
  titleGradient?: string;
  subtitle?: string;
  align?: "center" | "start";
  className?: string;
}

export function SectionTitle({
  badge,
  badgeVariant = "primary",
  title,
  titleGradient,
  subtitle,
  align = "center",
  className = ""
}: SectionTitleProps) {
  const isCenter = align === "center";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5 }}
      className={`max-w-3xl mb-12 md:mb-16 ${isCenter ? "mx-auto text-center" : "text-start"} ${className}`}
    >
      {badge && (
        <div className={`mb-4 flex ${isCenter ? "justify-center" : "justify-start"}`}>
          <Badge variant={badgeVariant}>{badge}</Badge>
        </div>
      )}

      <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white mb-4 sm:mb-6 leading-tight">
        {title}{" "}
        {titleGradient && (
          <span className="text-gradient-primary bg-clip-text">
            {titleGradient}
          </span>
        )}
      </h2>

      {subtitle && (
        <p className="text-base sm:text-lg text-slate-400 font-normal leading-relaxed">
          {subtitle}
        </p>
      )}
    </motion.div>
  );
}
