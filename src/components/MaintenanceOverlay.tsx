"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function MaintenanceOverlay() {
  const pathname = usePathname();
  const [isMaintenance, setIsMaintenance] = useState(false);
  const [broadcastNotice, setBroadcastNotice] = useState("");

  useEffect(() => {
    // Check maintenance status and broadcast notice in Supabase
    const checkStatus = async () => {
      try {
        const [{ data }, { data: noticeData }] = await Promise.all([
          supabase
            .from("site_settings")
            .select("blog_maintenance_mode")
            .eq("id", 1)
            .single(),
          supabase
            .from("blog_comments")
            .select("content")
            .eq("post_slug", "__nexus_maintenance_notice__")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

        if (noticeData && typeof noticeData.content === "string") {
          setBroadcastNotice(noticeData.content.trim());
        }

        if (data?.blog_maintenance_mode) {
          setIsMaintenance(true);
        } else {
          setIsMaintenance(false);
          const flicker = document.getElementById("maintenance-anti-flicker");
          if (flicker) flicker.remove();
        }
      } catch {
        setIsMaintenance(false);
        const flicker = document.getElementById("maintenance-anti-flicker");
        if (flicker) flicker.remove();
      }
    };

    checkStatus();

    // Poll every 5 seconds for instant state updates
    const interval = setInterval(checkStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  // Never block the admin command center!
  if (pathname === "/nexus" || pathname?.startsWith("/nexus/")) {
    if (typeof window !== "undefined") {
      const flicker = document.getElementById("maintenance-anti-flicker");
      if (flicker) flicker.remove();
    }
    return null;
  }

  if (!isMaintenance) return null;

  return (
    <div
      id="blog-maintenance-overlay"
      className="fixed inset-0 z-[999999] overflow-y-auto overflow-x-hidden bg-[#09090b] text-[#f4f4f5] flex flex-col justify-between min-h-screen"
    >
      {/* Top Header */}
      <header className="px-5 sm:px-10 py-4 sm:py-5 flex items-center justify-between border-b border-white/10 bg-[#09090b]/80 backdrop-blur-md">
        <div className="font-bold text-base tracking-tight text-white">
          blog.adhi.is-a.dev
        </div>

        <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1 rounded-full text-xs font-medium text-zinc-400">
          <span className="w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.6)]" />
          <span>Maintenance in progress</span>
        </div>
      </header>

      {/* Central Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="bg-[#121216]/90 border border-white/10 rounded-2xl p-6 sm:p-10 max-w-xl w-full shadow-2xl backdrop-blur-xl">
          <span className="inline-block text-xs font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-md uppercase tracking-wider mb-4">
            Under Maintenance
          </span>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight mb-3">
            The journal is temporarily offline.
          </h1>

          <p className="text-zinc-400 text-sm sm:text-base leading-relaxed mb-6">
            {broadcastNotice || (
              <>I&apos;m performing routine updates and publishing new articles. Reading access will resume shortly. If you need to reach me, feel free to send an email.</>
            )}
          </p>

          <div className="flex items-center gap-3.5 pt-5 border-t border-white/10 mb-6">
            <img
              className="w-11 h-11 rounded-full object-cover border border-white/15"
              src="https://avatars.githubusercontent.com/u/154442004?v=4"
              alt="Adarsh B A"
              width={44}
              height={44}
              loading="lazy"
              decoding="async"
            />
            <div>
              <div className="font-semibold text-sm text-white">Adarsh B A</div>
              <div className="text-xs text-zinc-500">Full-Stack Engineer</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3">
            <a
              href="mailto:contact@adhi.is-a.dev"
              className="w-full sm:w-auto inline-flex items-center justify-center bg-white hover:bg-zinc-200 text-black font-semibold text-sm px-5 py-2.5 rounded-lg transition-colors"
            >
              Contact Me
            </a>

            <a
              href="https://adhi.is-a.dev"
              className="w-full sm:w-auto inline-flex items-center justify-center bg-white/5 hover:bg-white/10 text-zinc-200 font-medium text-sm px-4 py-2.5 rounded-lg border border-white/10 transition-colors"
            >
              Visit Portfolio
            </a>

            <a
              href="https://adhi.is-a.dev/status"
              className="w-full sm:w-auto inline-flex items-center justify-center bg-white/5 hover:bg-white/10 text-zinc-200 font-medium text-sm px-4 py-2.5 rounded-lg border border-white/10 transition-colors"
            >
              System Status
            </a>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-5 sm:px-10 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-white/5 text-zinc-500 text-xs">
        <div>&copy; {new Date().getFullYear()} Adarsh B A</div>
        <div className="flex items-center gap-5">
          <a href="https://github.com/developeradhi" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
            GitHub
          </a>
          <a href="https://linkedin.com/in/developeradhi" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
            LinkedIn
          </a>
          <a href="https://adhi.is-a.dev/status" className="hover:text-white transition-colors">
            Status Page
          </a>
        </div>
      </footer>
    </div>
  );
}
