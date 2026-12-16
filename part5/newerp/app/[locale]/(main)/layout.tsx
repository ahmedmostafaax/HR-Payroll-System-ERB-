"use client";

import { useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { AppSidebar } from "@/components/sidebar/AppSidebar";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const mainRef = useRef<HTMLElement | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const savedScroll = sessionStorage.getItem(`main_scroll_${pathname}`);
    if (savedScroll && mainRef.current) {
      mainRef.current.scrollTop = Number(savedScroll);
    }
  }, [pathname]);

  const handleScroll = () => {
    if (mainRef.current) {
      sessionStorage.setItem(`main_scroll_${pathname}`, String(mainRef.current.scrollTop));
    }
  };

  return (
    <div className="flex h-screen bg-white w-full overflow-hidden">
      <AppSidebar />
      <main
        ref={mainRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto"
      >
        {children}
      </main>
    </div>
  );
}
