"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import LinkedInComments from "@/components/LinkedInComments";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { extractTagsAndCleanContent } from "@/lib/tags";
import { estimateReadingTime } from "@/lib/readingTime";

export type PostViewerProps = {
  initialTitle: string;
  initialDate: string;
  initialExcerpt: string;
  initialContentHtml?: string;
  initialRawContent?: string;
  initialTags?: string[];
  slug: string;
};

export default function PostViewerClient({
  initialTitle,
  initialDate,
  initialRawContent,
  initialTags,
  slug,
}: PostViewerProps) {
  const initialParsed = extractTagsAndCleanContent(initialRawContent || "");
  const [title, setTitle] = useState(initialTitle);
  const [date, setDate] = useState(initialDate);
  const [rawContent, setRawContent] = useState(initialParsed.cleanContent);
  const [tags, setTags] = useState<string[]>(
    initialTags && initialTags.length > 0 ? initialTags : initialParsed.tags
  );

  useEffect(() => {
    const fetchLatestPost = async () => {
      try {
        const { data, error } = await supabase
          .from("blog_posts")
          .select("*")
          .eq("slug", slug)
          .neq("published", false)
          .single();

        if (!error && data) {
          setTitle(data.title);
          setDate(data.created_at);
          if (data.content) {
            const parsed = extractTagsAndCleanContent(data.content);
            setRawContent(parsed.cleanContent);
            if (parsed.tags.length > 0) setTags(parsed.tags);
          }
        }
      } catch {
        // Fall back to initial content
      }
    };

    fetchLatestPost();

    const channel = supabase
      .channel(`realtime:post:${slug}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "blog_posts",
          filter: `slug=eq.${slug}`,
        },
        (payload) => {
          if (payload.new) {
            const updated = payload.new as any;
            if (updated.published === false) return;
            setTitle(updated.title);
            if (updated.content) {
              const parsed = extractTagsAndCleanContent(updated.content);
              setRawContent(parsed.cleanContent);
              setTags(parsed.tags);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [slug]);

  // Track per-post visit count & dwell time (seconds) for Nexus OS dashboard
  useEffect(() => {
    if (typeof window === "undefined" || !slug) return;
    if (window.location.pathname.startsWith("/nexus")) return;

    const startTs = Date.now();
    let recorded = false;

    const sendViewDuration = () => {
      if (recorded) return;
      const elapsedSec = Math.round((Date.now() - startTs) / 1000);
      if (elapsedSec < 1) return;
      recorded = true;

      void supabase
        .from("blog_comments")
        .insert([
          {
            post_slug: "__nexus_post_analytics__",
            user_name: slug,
            content: String(elapsedSec),
          },
        ])
        .then(
          () => {},
          () => {}
        );
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        sendViewDuration();
      }
    };

    window.addEventListener("pagehide", sendViewDuration);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", sendViewDuration);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      sendViewDuration();
    };
  }, [slug]);

  return (
    <article className="flex flex-col gap-8 max-w-3xl mx-auto w-full">
      <header className="flex flex-col gap-4 border-b border-neutral-800 pb-8 pt-8">
        <Link
          href="/"
          className="text-sm font-mono text-emerald-500 hover:text-emerald-400 mb-4 inline-flex items-center gap-2 transition-colors"
        >
          &larr; Back to all posts
        </Link>
        <h1 className="text-2xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white leading-tight">
          {title}
        </h1>
        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-neutral-500 font-mono mt-1 sm:mt-2">
          <time dateTime={date}>
            {new Date(date).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </time>
          <span>&bull;</span>
          <span>{estimateReadingTime(rawContent).label}</span>
          {tags.length > 0 && (
            <>
              <span>&bull;</span>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </header>

      {rawContent ? (
        <div className="prose prose-invert prose-emerald max-w-none prose-headings:font-bold prose-a:text-emerald-500 hover:prose-a:text-emerald-400 prose-pre:bg-neutral-900 prose-pre:border prose-pre:border-neutral-800 prose-pre:overflow-x-auto prose-pre:max-w-full break-words text-sm sm:text-base leading-relaxed">
          <MarkdownRenderer content={rawContent} />
        </div>
      ) : (
        <p className="text-sm text-neutral-500">Content unavailable.</p>
      )}

      <LinkedInComments slug={slug} />
    </article>
  );
}
