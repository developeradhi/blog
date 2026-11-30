"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import LinkedInComments from "@/components/LinkedInComments";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export type PostViewerProps = {
  initialTitle: string;
  initialDate: string;
  initialExcerpt: string;
  initialContentHtml?: string;
  initialRawContent?: string;
  slug: string;
};

export default function PostViewerClient({
  initialTitle,
  initialDate,
  initialExcerpt,
  initialContentHtml,
  initialRawContent,
  slug,
}: PostViewerProps) {
  const [title, setTitle] = useState(initialTitle);
  const [date, setDate] = useState(initialDate);
  const [rawContent, setRawContent] = useState(initialRawContent || "");
  const [isUsingLiveContent, setIsUsingLiveContent] = useState(!initialContentHtml);

  useEffect(() => {
    const fetchLatestPost = async () => {
      try {
        const { data, error } = await supabase
          .from("blog_posts")
          .select("*")
          .eq("slug", slug)
          .single();

        if (!error && data) {
          setTitle(data.title);
          setDate(data.created_at);
          if (data.content) {
            // Strip any internal metadata comment
            const cleanContent = data.content.replace(/<!-- meta-tags: .*? -->\n?/, "");
            setRawContent(cleanContent);
            setIsUsingLiveContent(true);
          }
        }
      } catch {
        // Fall back to initial content
      }
    };

    fetchLatestPost();

    // Subscribe to realtime updates for this specific article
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
            setTitle(updated.title);
            if (updated.content) {
              const clean = updated.content.replace(/<!-- meta-tags: .*? -->\n?/, "");
              setRawContent(clean);
              setIsUsingLiveContent(true);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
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
        <div className="flex items-center gap-3 text-xs sm:text-sm text-neutral-500 font-mono mt-1 sm:mt-2">
          <time dateTime={date}>
            {new Date(date).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </time>
        </div>
      </header>

      {/* Article Content: Live ReactMarkdown or pre-rendered HTML */}
      {isUsingLiveContent && rawContent ? (
        <div className="prose prose-invert prose-emerald max-w-none prose-headings:font-bold prose-a:text-emerald-500 hover:prose-a:text-emerald-400 prose-pre:bg-neutral-900 prose-pre:border prose-pre:border-neutral-800 prose-pre:overflow-x-auto prose-pre:max-w-full break-words text-sm sm:text-base leading-relaxed">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{rawContent}</ReactMarkdown>
        </div>
      ) : (
        <div
          className="prose prose-invert prose-emerald max-w-none prose-headings:font-bold prose-a:text-emerald-500 hover:prose-a:text-emerald-400 prose-pre:bg-neutral-900 prose-pre:border prose-pre:border-neutral-800 prose-pre:overflow-x-auto prose-pre:max-w-full break-words text-sm sm:text-base leading-relaxed"
          dangerouslySetInnerHTML={{ __html: initialContentHtml || "" }}
        />
      )}

      {/* LinkedIn Style Comments */}
      <LinkedInComments slug={slug} />
    </article>
  );
}
