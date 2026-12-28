"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

type Comment = {
  id: string;
  user_name: string;
  content: string;
  created_at: string;
  pending?: boolean;
};

export default function LinkedInComments({ slug }: { slug: string }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [userName, setUserName] = useState("Guest");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Fetch comments from Supabase
  useEffect(() => {
    let active = true;
    async function fetchComments() {
      const { data, error } = await supabase
        .from("blog_comments")
        .select("id, user_name, content, created_at")
        .eq("post_slug", slug)
        .order("created_at", { ascending: false });

      if (!active) return;
      if (data) {
        setComments(data);
      } else if (error) {
        setErrorMsg("Unable to load comments right now.");
      }
      setIsLoading(false);
    }
    fetchComments();
    return () => {
      active = false;
    };
  }, [slug]);

  const handlePost = async () => {
    const trimmedContent = newComment.trim();
    const trimmedName = userName.trim() || "Guest";
    if (!trimmedContent) return;

    setErrorMsg("");

    // Optimistic UI update with snapshot for rollback
    const tempId = `temp-${Date.now()}`;
    const prevComments = comments;
    const optimisticComment: Comment = {
      id: tempId,
      user_name: trimmedName,
      content: trimmedContent,
      created_at: new Date().toISOString(),
      pending: true,
    };

    setComments([optimisticComment, ...prevComments]);
    setNewComment("");

    try {
      const { data, error } = await supabase
        .from("blog_comments")
        .insert([
          {
            post_slug: slug,
            user_name: trimmedName,
            content: trimmedContent,
          },
        ])
        .select("id, user_name, content, created_at")
        .single();

      if (error) {
        // Rollback on server error
        setComments(prevComments);
        setNewComment(trimmedContent);
        setErrorMsg("Failed to post comment. Please try again.");
      } else if (data) {
        // Replace optimistic placeholder with authoritative DB row
        setComments((curr) =>
          curr.map((c) => (c.id === tempId ? data : c))
        );
        // Mirror comment to Google Sheets ("Blog Comments" tab)
        try {
          const sheetPayload = new FormData();
          sheetPayload.append("form_type", "blog_comments");
          sheetPayload.append("sheet_name", "Blog Comments");
          sheetPayload.append("source_site", "blog.adhi.is-a.dev");
          sheetPayload.append("post_slug", slug);
          sheetPayload.append("user_name", trimmedName);
          sheetPayload.append("comment", trimmedContent);
          sheetPayload.append("page_url", window.location.href);
          fetch(
            "https://script.google.com/macros/s/AKfycbzOtR67lJquBLOUxDrZ164tfUPb-Ly-TSRvjwApVKmDbgeY5fnh5VLSGYNJH94Ag-3D5Q/exec",
            { method: "POST", body: sheetPayload, mode: "no-cors", keepalive: true }
          ).catch(() => {});
        } catch {}
      } else {
        setComments((curr) =>
          curr.map((c) => (c.id === tempId ? { ...c, pending: false } : c))
        );
      }
    } catch {
      // Rollback on network failure
      setComments(prevComments);
      setNewComment(trimmedContent);
      setErrorMsg("Network error while posting comment. Please try again.");
    }
  };

  return (
    <div className="mt-16 pt-8 border-t border-neutral-800">
      <h2 className="text-2xl font-bold text-white mb-6">Discussion</h2>

      <div className="bg-neutral-900/40 border border-neutral-800 rounded-2xl p-4 sm:p-6 backdrop-blur-md">
        {/* Name Input */}
        <div className="mb-4">
          <input
            type="text"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            placeholder="Your Name (Optional)"
            aria-label="Your Name"
            maxLength={80}
            className="bg-neutral-950 border border-neutral-700 rounded-lg px-4 py-2 text-sm text-neutral-200 focus:outline-none focus:border-emerald-500 w-full max-w-xs"
          />
        </div>

        {/* Input Area */}
        <div className="flex gap-4 mb-8">
          <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0 border border-emerald-500/30 text-emerald-400 font-bold uppercase">
            {userName.charAt(0) || "G"}
          </div>
          <div className="flex-1">
            <textarea
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Add a comment..."
              aria-label="Add a comment"
              maxLength={2000}
              className="w-full bg-neutral-950 border border-neutral-700 rounded-xl p-4 text-sm text-neutral-200 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all resize-none min-h-[100px]"
            />
            {errorMsg && (
              <p className="text-xs text-red-400 mt-2" role="alert">
                {errorMsg}
              </p>
            )}
            <div className="flex justify-end mt-3">
              <button
                type="button"
                onClick={handlePost}
                disabled={!newComment.trim()}
                className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-neutral-950 font-bold py-2 px-6 rounded-full text-sm transition-colors"
              >
                Post
              </button>
            </div>
          </div>
        </div>

        {/* Comments Feed */}
        {isLoading ? (
          <p className="text-neutral-500 text-sm">Loading comments...</p>
        ) : comments.length === 0 ? (
          <p className="text-neutral-500 text-sm">No comments yet. Be the first to start the discussion!</p>
        ) : (
          <div className="flex flex-col gap-6">
            {comments.map((comment) => (
              <div
                key={comment.id}
                className={`flex gap-4 transition-opacity ${comment.pending ? "opacity-60" : "opacity-100"}`}
              >
                <div className="w-10 h-10 rounded-full bg-neutral-800 flex items-center justify-center shrink-0 border border-neutral-700 text-neutral-400 uppercase font-bold text-sm">
                  {comment.user_name.charAt(0) || "G"}
                </div>
                <div className="flex-1 flex flex-col gap-1">
                  <div className="bg-neutral-950/50 border border-neutral-800 rounded-2xl p-4 rounded-tl-none">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="text-sm font-bold text-neutral-200">{comment.user_name}</h4>
                        <p className="text-xs text-neutral-500">
                          {comment.pending ? "Posting..." : "Reader"}
                        </p>
                      </div>
                      <span className="text-xs text-neutral-500">
                        {new Date(comment.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-300 mt-3">{comment.content}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
