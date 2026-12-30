"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { extractTagsAndCleanContent } from "@/lib/tags";

export type BlogPostItem = {
  slug: string;
  title: string;
  excerpt: string;
  content?: string;
  created_at: string;
  updated_at?: string;
  reading_time?: string | number | null;
  published?: boolean;
};

const POSTS_CACHE_KEY = "_blog_posts_cache_v1";
const POSTS_CACHE_TTL_MS = 60 * 1000; // 60 seconds

export default function PostListClient({ initialPosts }: { initialPosts: BlogPostItem[] }) {
  const [posts, setPosts] = useState<BlogPostItem[]>(initialPosts);
  const [isLiveSyncing, setIsLiveSyncing] = useState(false);

  const readCache = (): BlogPostItem[] | null => {
    try {
      const raw = sessionStorage.getItem(POSTS_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.data) && Date.now() - parsed.ts < POSTS_CACHE_TTL_MS) {
        return parsed.data;
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  };

  const writeCache = (data: BlogPostItem[]) => {
    try {
      sessionStorage.setItem(POSTS_CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
    } catch {
      // Ignore storage quota errors
    }
  };

  const fetchLivePosts = async (force = false) => {
    if (!force) {
      const cached = readCache();
      if (cached) {
        setPosts(cached);
        return;
      }
    }
    try {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("slug, title, excerpt, content, created_at, updated_at, reading_time, published")
        .neq("published", false)
        .order("created_at", { ascending: false });

      if (!error && data) {
        setPosts(data);
        writeCache(data);
      }
    } catch {
      // Keep initial static posts on any network glitch
    }
  };

  useEffect(() => {
    fetchLivePosts(false);

    const channel = supabase
      .channel("realtime:public:blog_posts")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "blog_posts" },
        () => {
          setIsLiveSyncing(true);
          fetchLivePosts(true);
          setTimeout(() => setIsLiveSyncing(false), 2000);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const calculateReadingTime = (post: BlogPostItem) => {
    if (post.reading_time) return `${post.reading_time} min read`;
    const { cleanContent } = extractTagsAndCleanContent(post.content || post.excerpt || "");
    const words = cleanContent.trim().split(/\s+/).filter(Boolean).length;
    return `${Math.max(1, Math.ceil(words / 200))} min read`;
  };

  return (
    <section>
      <div className="flex items-center justify-between mb-6 sm:mb-8 pb-3 sm:pb-4 border-b border-white/10">
        <h2 className="text-xl sm:text-2xl font-semibold text-slate-100 flex items-center gap-2.5 sm:gap-3">
          <BookOpen size={22} className="text-indigo-400" /> Latest Entries
        </h2>

        {isLiveSyncing && (
          <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-mono animate-pulse">
            <Sparkles size={13} />
            <span>Syncing updates...</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {(() => {
          const now = Date.now();
          const visiblePosts = (posts || []).filter(
            (p) => !p.created_at || new Date(p.created_at).getTime() <= now
          );
          if (visiblePosts.length === 0) {
            return (
              <div className="col-span-full py-16 text-center border border-dashed border-white/10 rounded-2xl p-8">
                <p className="text-slate-400 text-base font-medium">No published articles yet.</p>
                <p className="text-slate-600 text-xs mt-1">Articles published via Nexus OS will automatically appear here in real time.</p>
              </div>
            );
          }
          return visiblePosts.map((post) => {
            const { tags } = extractTagsAndCleanContent(post.content || "");
            return (
              <Link key={post.slug} href={`/${post.slug}`} className="group block h-full fade-in">
                <article className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-8 h-full transition-all duration-300 hover:bg-white/[0.02] hover:-translate-y-1 flex flex-col justify-between ui-btn-press">
                  <div>
                    <div className="flex items-center gap-3 text-xs font-medium text-slate-500 mb-3 sm:mb-4 font-mono">
                      <time dateTime={post.created_at}>
                        {new Date(post.created_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </time>
                      <span>&bull;</span>
                      <span className="flex items-center gap-1 text-indigo-400/80">
                        <Clock size={12} /> {calculateReadingTime(post)}
                      </span>
                    </div>

                    <h3 className="text-xl sm:text-2xl font-bold text-slate-100 mb-2.5 sm:mb-3 group-hover:text-indigo-400 transition-colors leading-snug">
                      {post.title}
                    </h3>

                    <p className="text-slate-400 text-xs sm:text-sm leading-relaxed mb-4 line-clamp-3">
                      {post.excerpt}
                    </p>

                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-4">
                        {tags.slice(0, 4).map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-zinc-400"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-indigo-400 text-xs sm:text-sm font-semibold mt-auto pt-2">
                    <span>Read entry</span>
                    <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                  </div>
                </article>
              </Link>
            );
          });
        })()}
      </div>
    </section>
  );
}
