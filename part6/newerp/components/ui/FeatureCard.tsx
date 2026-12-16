"use client";

import React from "react";
import { motion } from "framer-motion";
import * as Icons from "lucide-react";
import { Card } from "./Card";
import { Badge } from "./Badge";

interface FeatureCardProps {
  iconName: string;
  title: string;
  description: string;
  badge?: string;
  highlight?: boolean;
  index?: number;
}

export function FeatureCard({
  iconName,
  title,
  description,
  badge,
  highlight = false,
  index = 0
}: FeatureCardProps) {
  // Dynamically resolve Lucide Icon safely
  const IconComponent = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[iconName] || Icons.Sparkles;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
    >
      <Card
        className={`h-full flex flex-col justify-between group ${
          highlight ? "border-indigo-500/40 bg-indigo-950/20 shadow-[0_0_30px_rgba(99,102,241,0.15)]" : ""
        }`}
        gradient={highlight}
      >
        <div>
          <div className="flex items-center justify-between mb-6">
            <div className={`p-3.5 rounded-2xl transition-all duration-300 ${
              highlight
                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/40"
                : "bg-slate-800/80 text-indigo-400 border border-white/10 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-500"
            }`}>
              <IconComponent className="w-6 h-6" />
            </div>
            {badge && <Badge variant={highlight ? "primary" : "outline"}>{badge}</Badge>}
          </div>

          <h3 className="text-xl font-bold text-white mb-3 group-hover:text-indigo-300 transition-colors">
            {title}
          </h3>

          <p className="text-slate-400 text-sm leading-relaxed font-normal">
            {description}
          </p>
        </div>

        <div className="mt-6 pt-4 border-t border-white/5 flex items-center text-xs font-semibold text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity">
          <span>Learn more</span>
          <Icons.ArrowRight className="w-3.5 h-3.5 ms-1 group-hover:translate-x-1 transition-transform rtl:rotate-180" />
        </div>
      </Card>
    </motion.div>
  );
}
