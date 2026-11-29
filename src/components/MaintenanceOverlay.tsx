"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function MaintenanceOverlay() {
  const pathname = usePathname();
  const [isMaintenance, setIsMaintenance] = useState(false);
  const [latency, setLatency] = useState(24);

  useEffect(() => {
    // Check maintenance status in Supabase
    const checkStatus = async () => {
      try {
        const { data } = await supabase
          .from("site_settings")
          .select("blog_maintenance_mode")
          .eq("id", 1)
          .single();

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

    // Heartbeat latency jitter
    const latencyInterval = setInterval(() => {
      setLatency(Math.floor(18 + Math.random() * 12));
    }, 3000);

    return () => {
      clearInterval(interval);
      clearInterval(latencyInterval);
    };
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
      className="fixed inset-0 z-[999999] overflow-y-auto overflow-x-hidden bg-[#070709] text-slate-100 flex flex-col justify-between min-h-screen"
      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
    >
      {/* Ambient Cybernetic Glows */}
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background:
            "radial-gradient(circle at 15% 20%, rgba(99, 102, 241, 0.12) 0%, transparent 45%), radial-gradient(circle at 85% 80%, rgba(6, 182, 212, 0.09) 0%, transparent 50%), radial-gradient(circle at 50% 50%, rgba(245, 158, 11, 0.04) 0%, transparent 60%)",
        }}
        aria-hidden="true"
      />

      {/* Cyber Grid Pattern */}
      <div
        className="fixed inset-0 pointer-events-none z-[1] opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255, 255, 255, 0.02) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.02) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          maskImage: "radial-gradient(ellipse at center, rgba(0,0,0,1) 30%, rgba(0,0,0,0) 80%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, rgba(0,0,0,1) 30%, rgba(0,0,0,0) 80%)",
        }}
        aria-hidden="true"
      />

      {/* Top Telemetry Header */}
      <header className="relative z-10 px-5 sm:px-10 py-4 sm:py-5 flex items-center justify-between border-b border-white/5 bg-[#070709]/70 backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <span className="font-extrabold text-base sm:text-lg tracking-tight text-white">
            BLOG.ADHI.IS-A.DEV
          </span>
          <span className="font-mono text-xs font-medium text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-2 py-0.5 rounded-md">
            JOURNAL
          </span>
        </div>

        <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/25 px-3.5 py-1.5 rounded-full font-mono text-xs font-semibold text-amber-200">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          <span>EDITORIAL SPRINT IN PROGRESS</span>
        </div>
      </header>

      {/* Central Hero Terminal */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="bg-[#0e121b]/80 border border-white/10 rounded-3xl p-6 sm:p-12 max-w-4xl w-full shadow-2xl backdrop-blur-2xl relative overflow-hidden">
          {/* Subtle Top Glow Accent */}
          <div className="absolute top-0 left-10 right-10 h-px bg-gradient-to-r from-transparent via-indigo-500/60 to-transparent" />

          {/* Badge Pill */}
          <div className="inline-flex items-center gap-2 bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 text-xs font-bold uppercase tracking-wider px-3.5 py-1.5 rounded-full mb-5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
            <span>Publication Architecture Sprint</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08] mb-4 bg-gradient-to-br from-white via-indigo-100 to-indigo-300 bg-clip-text text-transparent">
            Elevating the Reading Architecture.
          </h1>

          <p className="text-slate-400 text-base sm:text-lg leading-relaxed max-w-2xl mb-8">
            We are fine-tuning our deep technical essays, code block formatting engines, and interactive telemetry sandboxes. Publication access will resume shortly.
          </p>

          {/* Diagnostics Telemetry Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-8">
            <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 transition-all hover:bg-white/[0.04] hover:border-indigo-500/30">
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-xs font-semibold text-slate-400 uppercase tracking-wide">
                  Content Engine
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]" />
              </div>
              <div className="text-sm font-bold text-white mb-0.5">MDX v3 & Shiki</div>
              <div className="text-xs text-slate-500">Syntax Highlight Pre-warming</div>
            </div>

            <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 transition-all hover:bg-white/[0.04] hover:border-indigo-500/30">
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-xs font-semibold text-slate-400 uppercase tracking-wide">
                  Edge Delivery
                </span>
                <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.5)]" />
              </div>
              <div className="text-sm font-bold text-white mb-0.5">Global Turbopack</div>
              <div className="text-xs text-slate-500">Sub-second SSG Prerendering</div>
            </div>

            <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 transition-all hover:bg-white/[0.04] hover:border-indigo-500/30">
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-xs font-semibold text-slate-400 uppercase tracking-wide">
                  Telemetry Sync
                </span>
                <span className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]" />
              </div>
              <div className="text-sm font-bold text-white mb-0.5">Zero-Loss Sync</div>
              <div className="text-xs text-slate-500">Database Cold Backups Verified</div>
            </div>
          </div>

          {/* Oscilloscope Heartbeat Live Wave */}
          <div className="mb-8 px-4 py-3 bg-black/40 border border-white/5 rounded-xl flex items-center gap-4">
            <span className="font-mono text-xs text-slate-500 whitespace-nowrap">HEARTBEAT: ACTIVE</span>
            <svg className="flex-1 h-6 stroke-cyan-400 stroke-[1.8] fill-none drop-shadow-[0_0_4px_rgba(6,182,212,0.5)]" viewBox="0 0 400 30" preserveAspectRatio="none">
              <path d="M0,15 L60,15 L75,3 L90,27 L105,8 L120,20 L135,15 L220,15 L235,5 L250,25 L265,12 L280,18 L295,15 L400,15" />
            </svg>
            <span className="font-mono text-xs text-slate-400">{latency}ms</span>
          </div>

          {/* Profile & CTA Action Row */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-5 pt-6 border-t border-white/5">
            <div className="flex items-center gap-3.5">
              <div className="relative">
                <img
                  className="w-12 h-12 rounded-full object-cover border-2 border-indigo-500/40 bg-slate-800"
                  src="https://avatars.githubusercontent.com/u/154442004?v=4"
                  alt="Adarsh B A"
                  width={48}
                  height={48}
                />
                <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 border-2 border-[#070709] rounded-full" />
              </div>
              <div>
                <div className="font-bold text-sm text-white">Adarsh B A</div>
                <div className="text-xs text-slate-400">Full-Stack Engineer & Systems Architect</div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <a
                href="mailto:contact@adhi.is-a.dev"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-semibold text-sm px-5 py-2.5 rounded-xl border border-white/10 shadow-lg shadow-indigo-500/25 transition-all"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
                <span>Contact Engineer</span>
              </a>

              <a
                href="https://adhi.is-a.dev"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-slate-200 font-semibold text-sm px-5 py-2.5 rounded-xl border border-white/10 transition-all"
              >
                <span>Visit Portfolio</span>
              </a>

              <a
                href="https://adhi.is-a.dev/status.html"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-slate-200 font-semibold text-sm px-5 py-2.5 rounded-xl border border-white/10 transition-all"
              >
                <span>Live Status</span>
              </a>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 px-5 sm:px-10 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-white/5 text-slate-500 font-mono text-xs">
        <div>REALTIME TELEMETRY ACTIVE &bull; NODE: AP-SOUTH-1</div>
        <div className="flex items-center gap-5">
          <a href="https://github.com/developeradhi" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
            GitHub
          </a>
          <a href="https://linkedin.com/in/developeradhi" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
            LinkedIn
          </a>
          <a href="https://adhi.is-a.dev/status.html" className="hover:text-white transition-colors">
            System Health
          </a>
        </div>
      </footer>
    </div>
  );
}
