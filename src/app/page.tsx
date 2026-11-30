import { Terminal } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import PostListClient from '@/components/PostListClient';

export default async function Home() {
  const { data: posts } = await supabase
    .from('blog_posts')
    .select('*')
    .neq('published', false)
    .order('created_at', { ascending: false });

  return (
    <main className="min-h-screen bg-[#070709] text-slate-200 overflow-hidden relative font-sans">
      <div className="ambient-glow"></div>
      <div className="noise-overlay"></div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-20 relative z-10">
        <header className="mb-12 sm:mb-20 fade-in">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold tracking-wide uppercase mb-4 sm:mb-6">
            <Terminal size={14} /> Engineering Journal
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-7xl font-bold tracking-tight mb-4 sm:mb-6 bg-clip-text text-transparent bg-gradient-to-r from-slate-100 via-slate-300 to-indigo-400 leading-tight">
            Building at the <br className="hidden sm:block"/> Edge of Compute.
          </h1>
          <p className="text-base sm:text-lg text-slate-400 max-w-2xl leading-relaxed">
            Deep dives into frontend architecture, database reliability, and the engineering decisions behind scalable applications.
          </p>
        </header>

        <PostListClient initialPosts={posts || []} />
      </div>
    </main>
  );
}
