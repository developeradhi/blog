"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";

export default function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isNexus = pathname === "/nexus" || pathname?.startsWith("/nexus/");

  if (isNexus) {
    return <div className="w-full min-h-screen flex flex-col">{children}</div>;
  }

  return (
    <>
      <header className="sticky top-0 z-50 backdrop-blur-2xl bg-zinc-950/80 border-b border-white/5">
        <nav className="max-w-5xl mx-auto w-full px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="font-bold tracking-tight text-white flex items-center gap-2.5 sm:gap-3 group text-sm sm:text-base">
            <span className="w-6 h-6 rounded bg-white flex items-center justify-center text-black group-hover:scale-95 transition-transform flex-shrink-0">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16m-7 6h7" /></svg>
            </span>
            <span>ADARSH <span className="text-zinc-500 font-normal">JOURNAL</span></span>
          </Link>
          <div className="flex items-center gap-3 sm:gap-6 text-xs font-semibold tracking-wider uppercase">
            <a href="https://adhi.is-a.dev" target="_blank" rel="noopener noreferrer" className="text-zinc-400 hover:text-white transition-colors py-2 px-1">Portfolio</a>
          </div>
        </nav>
      </header>
      
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-10 pb-10 sm:pb-20">
        {children}
      </main>

      <footer className="py-8 sm:py-12 border-t border-white/5 mt-auto">
        <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-zinc-500 text-center sm:text-left">
          <p>© {new Date().getFullYear()} Adarsh B A. Engineered in monochrome.</p>
          <div className="flex gap-6">
            <a href="https://twitter.com/itzz__adhi" target="_blank" rel="noopener noreferrer" aria-label="Adarsh on X (Twitter)" className="hover:text-white transition-colors">X (Twitter)</a>
            <a href="https://github.com/developeradhi" target="_blank" rel="noopener noreferrer" aria-label="Adarsh on GitHub" className="hover:text-white transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </>
  );
}
