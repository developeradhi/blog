"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import PostViewerClient from "@/components/PostViewerClient";

export default function NotFound() {
  const [slug, setSlug] = useState<string | null>(null);
  const [postData, setPostData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const path = window.location.pathname;

    // Redirect legacy /blog/<slug> URLs cleanly to /<slug>
    const legacyMatch = path.match(/^\/blog\/([^/]+)\/?$/);
    if (legacyMatch && legacyMatch[1]) {
      window.location.replace(`/${legacyMatch[1]}`);
      return;
    }

    // Match root-level /<slug> (excluding reserved system paths)
    const rootMatch = path.match(/^\/([^/]+)\/?$/);
    const candidateSlug = rootMatch?.[1];
    const reserved = new Set(["nexus", "robots.txt", "sitemap.xml", "llms.txt", "404", "404.html"]);

    if (candidateSlug && !reserved.has(candidateSlug)) {
      setSlug(candidateSlug);

      const loadPost = async () => {
        try {
          const { data, error } = await supabase
            .from("blog_posts")
            .select("*")
            .eq("slug", candidateSlug)
            .neq("published", false)
            .maybeSingle();

          if (!error && data) {
            setPostData(data);
          }
        } catch {
          // Ignore
        } finally {
          setIsLoading(false);
        }
      };

      loadPost();
    } else {
      setIsLoading(false);
    }
  }, []);

  if (slug && isLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 text-white">
        <Loader2 size={24} className="animate-spin text-emerald-400" />
        <p className="text-xs text-zinc-500 font-mono tracking-widest uppercase">
          Loading Article from Cloud...
        </p>
      </div>
    );
  }

  if (postData) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <PostViewerClient
          initialTitle={postData.title}
          initialDate={postData.created_at}
          initialExcerpt={postData.excerpt || ""}
          initialRawContent={postData.content || ""}
          slug={postData.slug}
        />
      </div>
    );
  }

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
      <p className="text-xs font-mono text-zinc-500 uppercase tracking-widest mb-3">
        404
      </p>

      <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight mb-3">
        Page not found
      </h1>

      <p className="text-zinc-400 text-sm sm:text-base max-w-md mx-auto leading-relaxed mb-8">
        This post doesn&apos;t exist, was moved, or is currently saved as a draft.
      </p>

      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 bg-white hover:bg-zinc-200 text-black font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-lg transition-colors"
        >
          <ArrowLeft size={16} />
          <span>Back to Journal</span>
        </Link>

        <a
          href="https://adhi.is-a.dev"
          className="inline-flex items-center gap-2 bg-white/5 hover:bg-white/10 text-zinc-300 font-medium text-xs sm:text-sm px-4 py-2.5 rounded-lg border border-white/10 transition-colors"
        >
          <BookOpen size={16} />
          <span>Portfolio</span>
        </a>
      </div>
    </div>
  );
}
