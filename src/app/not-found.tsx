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
    const match = path.match(/^\/blog\/([^/]+)/);

    if (match && match[1]) {
      const dynamicSlug = match[1];
      setSlug(dynamicSlug);

      // Attempt to load this dynamic post from Supabase
      const loadPost = async () => {
        try {
          const { data, error } = await supabase
            .from("blog_posts")
            .select("*")
            .eq("slug", dynamicSlug)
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

  // If loading a potential blog article via SPA routing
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

  // If article was dynamically found in Supabase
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

  // True 404
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-semibold tracking-wide uppercase mb-6 font-mono">
        404 &bull; Transmission Interrupted
      </div>

      <h1 className="text-4xl sm:text-6xl font-extrabold text-white tracking-tight mb-4">
        Entry Not Found
      </h1>

      <p className="text-zinc-400 text-sm sm:text-base max-w-md mx-auto leading-relaxed mb-8">
        The requested article does not exist or has been archived. Check the live journal directory for available research entries.
      </p>

      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 bg-white hover:bg-zinc-200 text-black font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-lg transition-colors"
        >
          <ArrowLeft size={16} />
          <span>Return to Journal</span>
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
