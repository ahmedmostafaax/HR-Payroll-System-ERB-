"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { motion, AnimatePresence } from "framer-motion";
import { Layers, Globe, Menu, X, ArrowRight, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useTheme } from "@/components/ThemeProvider";

export function Navbar() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAr = locale === "ar";

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { href: `/${locale}`, label: isAr ? "الرئيسية" : "Home" },
    { href: `/${locale}/features`, label: isAr ? "المميزات" : "Features" },
    { href: `/${locale}/solutions`, label: isAr ? "الحلول" : "Solutions" },
    { href: `/${locale}/pricing`, label: isAr ? "الأسعار" : "Pricing" },
    { href: `/${locale}/about`, label: isAr ? "عن المنصة" : "About" },
    { href: `/${locale}/contact`, label: isAr ? "تواصل معنا" : "Contact" },
  ];

  const switchLanguage = () => {
    const newLocale = isAr ? "en" : "ar";
    const newPath = pathname.replace(`/${locale}`, `/${newLocale}`);
    router.push(newPath || `/${newLocale}`);
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? "glass-nav py-3 shadow-xl"
          : "bg-transparent py-5"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          {/* Brand Logo */}
          <Link href={`/${locale}`} className="flex items-center gap-3 group">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/30 group-hover:scale-105 transition-transform">
              <Layers className="w-5 h-5 text-white" />
              <div className="absolute -inset-1 rounded-xl bg-indigo-500/20 blur-sm group-hover:bg-indigo-500/40 transition-all -z-10" />
            </div>
            <div className="flex flex-col">
              <span className="text-xl font-extrabold tracking-tight text-foreground flex items-center gap-1.5">
                ERB <span className="text-gradient-primary">Cloud</span>
              </span>
              <span className="text-[10px] text-slate-400 font-medium tracking-wider">
                HR & Payroll Engine
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 bg-slate-900/60 backdrop-blur-xl border border-white/10 px-4 py-1.5 rounded-full shadow-inner">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition-all ${
                    isActive
                      ? "text-white bg-indigo-600/80 shadow-md shadow-indigo-500/30"
                      : "text-slate-300 hover:text-white hover:bg-white/5"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Action Buttons */}
          <div className="hidden lg:flex items-center gap-2.5">
            {/* Dark / Light Mode Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-2.5 rounded-xl border border-white/10 bg-slate-900/80 text-slate-300 hover:text-white hover:border-white/20 transition-all cursor-pointer font-bold"
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-400" />
              )}
            </button>

            {/* Language Switcher */}
            <button
              onClick={switchLanguage}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/10 bg-slate-900/80 text-xs font-extrabold text-slate-300 hover:text-white hover:border-white/20 transition-all cursor-pointer"
              title="Switch Language"
            >
              <Globe className="w-3.5 h-3.5 text-indigo-400" />
              <span>{isAr ? "English" : "العربية"}</span>
            </button>

            {/* Login */}
            <Button
              href={`/${locale}/login`}
              variant="outline"
              size="sm"
              className="bg-white/40 dark:bg-slate-900/40 backdrop-blur-md border border-slate-300 dark:border-white/20 text-slate-900 dark:text-slate-100 hover:bg-white dark:hover:bg-white hover:text-black dark:hover:text-black hover:border-white font-black tracking-wide transition-all shadow-xs"
            >
              {isAr ? "تسجيل الدخول" : "Sign In"}
            </Button>

            {/* Primary CTA */}
            <Button href={`/${locale}/demo`} variant="primary" size="sm" iconRight={<ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />}>
              {isAr ? "احجز عرضاً حياً" : "Book Demo"}
            </Button>
          </div>

          {/* Mobile Controls */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-white/10 text-slate-300 text-xs font-bold"
            >
              {theme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-400" />}
            </button>

            <button
              onClick={switchLanguage}
              className="p-2 rounded-lg border border-white/10 text-slate-300 text-xs font-bold"
            >
              {isAr ? "EN" : "AR"}
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-xl bg-slate-900 border border-white/10 text-white hover:bg-slate-800 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden bg-white/95 dark:bg-slate-950/95 backdrop-blur-2xl border-b border-slate-200 dark:border-white/10 px-4 pt-4 pb-6 overflow-hidden shadow-2xl"
          >
            <div className="grid grid-cols-2 gap-2 mb-6">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 text-sm font-semibold rounded-xl text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-white bg-slate-100/80 dark:bg-slate-900/60 hover:bg-indigo-50 dark:hover:bg-slate-900 border border-slate-200/80 dark:border-white/10 transition-colors"
                >
                  {link.label}
                </Link>
              ))}
            </div>

            <div className="flex flex-col gap-3 pt-4 border-t border-slate-200 dark:border-white/10">
              <Link
                href={`/${locale}/login`}
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-3 rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-extrabold text-center text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-all shadow-xs block"
              >
                {isAr ? "تسجيل الدخول" : "Sign In"}
              </Link>
              <Button href={`/${locale}/demo`} onClick={() => setMobileMenuOpen(false)} variant="primary" fullWidth size="md">
                {isAr ? "احجز عرضاً حياً الان" : "Book Demo"}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
