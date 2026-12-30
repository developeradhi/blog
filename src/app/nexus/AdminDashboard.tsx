"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { estimateReadingTime } from "@/lib/readingTime";
import {
  PenLine,
  Files,
  Sliders,
  ShieldCheck,
  LogOut,
  Image as ImageIcon,
  Eye,
  Columns2,
  Code,
  Bold,
  Italic,
  Heading,
  Link as LinkIcon,
  Search,
  ExternalLink,
  Activity,
  CheckCircle2,
  AlertCircle,
  Copy,
  RefreshCw,
  Loader2,
  Upload,
  Download,
  Share2,
  Tag,
  X,
  FileText,
  Check,
  Trash2,
  Globe,
  Server,
  Database,
  Sparkles,
  Clock,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Minus,
  Smile,
  Info,
  Terminal,
  MessageSquare,
} from "lucide-react";

export default function AdminDashboard({ user, onLogout }: { user: any; onLogout?: () => void }) {
  const [activeTab, setActiveTab] = useState<"write" | "manage" | "comments" | "media" | "system" | "security">("write");
  const [existingPosts, setExistingPosts] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [postFilter, setPostFilter] = useState<"all" | "published" | "drafts">("all");
  const [commentsList, setCommentsList] = useState<any[]>([]);
  const [commentFilter, setCommentFilter] = useState<"all" | "comments" | "notices">("all");
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [replyingTo, setReplyingTo] = useState<any | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isExportingBackup, setIsExportingBackup] = useState(false);
  const [autosavedAt, setAutosavedAt] = useState<string | null>(null);
  const [recoverableDraft, setRecoverableDraft] = useState<any | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  // Editor State
  const [slug, setSlug] = useState("");
  const [originalSlug, setOriginalSlug] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [tags, setTags] = useState<string[]>(["Architecture", "Next.js"]);
  const [tagInput, setTagInput] = useState("");
  const [customPublishDate, setCustomPublishDate] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [editorMode, setEditorMode] = useState<"write" | "preview" | "split">("split");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  // Group A: Snippets & Media Drawer
  const [codeLang, setCodeLang] = useState("typescript");
  const [mediaAssets, setMediaAssets] = useState<any[]>([]);
  const [isLoadingMedia, setIsLoadingMedia] = useState(false);
  const [isUploadingAsset, setIsUploadingAsset] = useState(false);
  const [mediaSearch, setMediaSearch] = useState("");
  const [bucketMissing, setBucketMissing] = useState(false);

  // Group B: Social Preview Drawer
  const [showSocialPreview, setShowSocialPreview] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [socialPlatform, setSocialPlatform] = useState<"twitter" | "linkedin" | "discord">("twitter");

  // Group C: System & Telemetry State
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [blogMaintenanceMode, setBlogMaintenanceMode] = useState(false);
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [isSavingNotice, setIsSavingNotice] = useState(false);
  const [dbLatency, setDbLatency] = useState<number | null>(null);
  const [isPingingDb, setIsPingingDb] = useState(false);
  const [storageCount, setStorageCount] = useState<number>(0);
  const [ghRuns, setGhRuns] = useState<any[]>([]);
  const [isLoadingRuns, setIsLoadingRuns] = useState(false);
  const [ghToken, setGhToken] = useState("");
  const [isTriggeringDeploy, setIsTriggeringDeploy] = useState(false);

  // 2FA State
  const [totpQR, setTotpQR] = useState("");
  const [totpSecret, setTotpSecret] = useState("");
  const [totpFactorId, setTotpFactorId] = useState("");
  const [totpVerifyCode, setTotpVerifyCode] = useState("");
  const [totpEnrolled, setTotpEnrolled] = useState(false);
  const [totpMessage, setTotpMessage] = useState("");
  const [totpLoading, setTotpLoading] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Ultra-level Auth: 30-min idle auto-lock & password change
  const IDLE_LIMIT_SECONDS = 30 * 60;
  const [idleSecondsLeft, setIdleSecondsLeft] = useState(IDLE_LIMIT_SECONDS);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwUpdating, setPwUpdating] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    const resetIdle = () => setIdleSecondsLeft(IDLE_LIMIT_SECONDS);
    window.addEventListener("mousemove", resetIdle, { passive: true });
    window.addEventListener("keydown", resetIdle, { passive: true });
    window.addEventListener("scroll", resetIdle, { passive: true });
    const interval = setInterval(() => {
      setIdleSecondsLeft((prev) => {
        if (prev <= 1) {
          supabase.auth.signOut().then(() => {
            if (onLogout) onLogout();
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      window.removeEventListener("mousemove", resetIdle);
      window.removeEventListener("keydown", resetIdle);
      window.removeEventListener("scroll", resetIdle);
      clearInterval(interval);
    };
  }, []);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwFeedback(null);
    if (newPassword.length < 10) {
      setPwFeedback({ text: "Password must be at least 10 characters.", isError: true });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwFeedback({ text: "Passwords do not match.", isError: true });
      return;
    }
    setPwUpdating(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPwFeedback({ text: error.message || "Failed to update password.", isError: true });
      } else {
        setNewPassword("");
        setConfirmPassword("");
        setPwFeedback({ text: "Administrator password updated successfully.", isError: false });
      }
    } catch (err: any) {
      setPwFeedback({ text: err.message || "Unexpected error updating password.", isError: true });
    } finally {
      setPwUpdating(false);
    }
  };

  const formattedIdleTimer = `${String(Math.floor(idleSecondsLeft / 60)).padStart(2, "0")}:${String(
    idleSecondsLeft % 60
  ).padStart(2, "0")}`;

  // Per-post views & dwell time aggregated from __nexus_post_analytics__ rows
  const formatDuration = (secs: number) => {
    const safe = Math.max(0, Math.round(secs));
    if (safe < 60) return `${safe}s`;
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}m ${s}s`;
  };
  const postStatsMap = commentsList.reduce<Record<string, { views: number; totalSec: number; avgSec: number }>>(
    (acc, row) => {
      if (row.post_slug !== "__nexus_post_analytics__") return acc;
      const targetSlug = row.user_name || "";
      const sec = Math.max(0, parseInt(row.content || "0", 10) || 0);
      if (!targetSlug) return acc;
      const curr = acc[targetSlug] || { views: 0, totalSec: 0, avgSec: 0 };
      const views = curr.views + 1;
      const totalSec = curr.totalSec + sec;
      acc[targetSlug] = { views, totalSec, avgSec: Math.round(totalSec / views) };
      return acc;
    },
    {}
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaAssetInputRef = useRef<HTMLInputElement>(null);
  const mdImportInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetchPosts();
    fetchComments();
    fetchSettings();
    checkTotpEnrolled();
    pingDatabase();
    fetchMediaAssets();
    fetchBroadcastNotice();
    fetchGithubRuns();

    if (typeof window !== "undefined") {
      const savedToken = localStorage.getItem("nexus_gh_pat") || "";
      if (savedToken) setGhToken(savedToken);

      try {
        const draftRaw = localStorage.getItem("nexus_editor_autosave");
        if (draftRaw) {
          const parsed = JSON.parse(draftRaw);
          if (parsed && (parsed.title || parsed.content)) {
            setRecoverableDraft(parsed);
          }
        }
      } catch {
        // Ignore invalid autosave payload
      }
    }
  }, []);

  // Group 1: Debounced autosave to localStorage
  useEffect(() => {
    if (!title.trim() && !content.trim() && !excerpt.trim()) {
      setIsDirty(false);
      return;
    }
    setIsDirty(true);
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          "nexus_editor_autosave",
          JSON.stringify({ slug, title, excerpt, content, tags, isPublished, savedAt: new Date().toISOString() })
        );
        setAutosavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      } catch {
        // Ignore storage errors
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [slug, title, excerpt, content, tags, isPublished]);

  // Group 1: Warn before closing tab with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  // Group 1: Keyboard shortcuts (Ctrl+S draft, Ctrl+Shift+P publish, Ctrl+B bold, Ctrl+I italic)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTab !== "write") return;
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();

      if (key === "s") {
        e.preventDefault();
        handleSave(false);
      } else if (e.shiftKey && key === "p") {
        e.preventDefault();
        handleSave(true);
      } else if (document.activeElement === textareaRef.current && key === "b") {
        e.preventDefault();
        insertSnippet("**", "**", "bold text");
      } else if (document.activeElement === textareaRef.current && key === "i") {
        e.preventDefault();
        insertSnippet("*", "*", "italic text");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleDuplicatePost = (post: any) => {
    const baseSlug = `${post.slug}-copy`;
    setSlug(baseSlug);
    setOriginalSlug(null);
    setTitle(`${post.title || "Untitled"} (Copy)`);
    setExcerpt(post.excerpt || "");
    setIsPublished(false);
    const rawContent = post.content || "";
    const tagsMatch = rawContent.match(/<!--\s*meta-tags:\s*(.*?)\s*-->/);
    setTags(
      tagsMatch?.[1]
        ? tagsMatch[1].split(",").map((t: string) => t.trim()).filter(Boolean)
        : ["Engineering"]
    );
    setContent(rawContent.replace(/<!--\s*meta-tags:\s*.*?\s*-->\r?\n?/g, ""));
    setActiveTab("write");
    setIsError(false);
    setMessage(`Cloned "${post.slug}" as a new draft. Update the slug before publishing.`);
  };

  const handleReplySubmit = async () => {
    if (!replyingTo || !replyText.trim()) return;
    const text = replyText.trim();
    const tempId = `temp-${Date.now()}`;
    const prev = commentsList;
    const optimisticRow = {
      id: tempId,
      post_slug: replyingTo.post_slug,
      user_name: "Adarsh B A (Author)",
      content: text,
      created_at: new Date().toISOString(),
    };

    setCommentsList((curr) => [optimisticRow, ...curr]);
    setReplyingTo(null);
    setReplyText("");

    try {
      const { data, error } = await supabase
        .from("blog_comments")
        .insert([
          {
            post_slug: replyingTo.post_slug,
            user_name: "Adarsh B A (Author)",
            content: text,
          },
        ])
        .select("id, post_slug, user_name, content, created_at")
        .single();

      if (error) {
        setCommentsList(prev);
        setIsError(true);
        setMessage("Failed to post reply (rolled back): " + error.message);
      } else if (data) {
        setCommentsList((curr) => curr.map((c) => (c.id === tempId ? data : c)));
        setIsError(false);
        setMessage("Author reply posted.");
        setTimeout(() => setMessage(""), 3000);
      }
    } catch (err: any) {
      setCommentsList(prev);
      setIsError(true);
      setMessage("Failed to post reply (rolled back): " + (err.message || err));
    }
  };

  const handleClearOldNotices = async () => {
    const noticeRows = commentsList.filter((c) => c.post_slug === "__nexus_maintenance_notice__");
    if (noticeRows.length === 0) return;
    if (!confirm(`Delete all ${noticeRows.length} saved maintenance notice row(s)?`)) return;

    const prev = commentsList;
    setCommentsList((curr) => curr.filter((c) => c.post_slug !== "__nexus_maintenance_notice__"));

    try {
      const { data, error } = await supabase
        .from("blog_comments")
        .delete()
        .eq("post_slug", "__nexus_maintenance_notice__")
        .select("id");

      if (error || !data || data.length === 0) {
        setCommentsList(prev);
        setIsError(true);
        setMessage(
          error
            ? "Failed to clear notices (rolled back): " + error.message
            : "Delete blocked by Supabase RLS (0 rows removed — rolled back). Add a FOR DELETE policy on public.blog_comments for authenticated users."
        );
      } else {
        setIsError(false);
        setMessage(`Cleared ${data.length} maintenance notice row(s).`);
        setTimeout(() => setMessage(""), 3500);
      }
    } catch (err: any) {
      setCommentsList(prev);
      setIsError(true);
      setMessage("Failed to clear notices (rolled back): " + (err.message || err));
    }
  };

  const handleExportBackup = async () => {
    setIsExportingBackup(true);
    try {
      const [{ data: posts }, { data: comments }, { data: settings }] = await Promise.all([
        supabase.from("blog_posts").select("*"),
        supabase.from("blog_comments").select("*"),
        supabase.from("site_settings").select("*"),
      ]);
      const backup = {
        exported_at: new Date().toISOString(),
        blog_posts: posts || [],
        blog_comments: comments || [],
        site_settings: settings || [],
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nexus-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setIsError(false);
      setMessage("Full database backup exported as JSON.");
      setTimeout(() => setMessage(""), 3500);
    } catch (err: any) {
      setIsError(true);
      setMessage("Backup failed: " + (err.message || err));
    } finally {
      setIsExportingBackup(false);
    }
  };

  const handleSignOutAllDevices = async () => {
    if (!confirm("Sign out of Nexus OS across all devices and browsers?")) return;
    await supabase.auth.signOut({ scope: "global" });
    if (onLogout) onLogout();
  };

  const fetchComments = async () => {
    setIsLoadingComments(true);
    try {
      const { data, error } = await supabase
        .from("blog_comments")
        .select("id, post_slug, user_name, content, created_at")
        .order("created_at", { ascending: false });

      if (!error && data) {
        setCommentsList(data);
      }
    } catch {
      // Ignore network errors
    } finally {
      setIsLoadingComments(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const prev = commentsList;
    // Optimistic UI delete
    setCommentsList((curr) => curr.filter((c) => c.id !== commentId));

    try {
      const { data, error } = await supabase
        .from("blog_comments")
        .delete()
        .eq("id", commentId)
        .select("id");
      if (error || !data || data.length === 0) {
        // Rollback on failure or silent RLS 0-row block
        setCommentsList(prev);
        setIsError(true);
        setMessage(
          error
            ? "Failed to delete entry (rolled back): " + error.message
            : "Delete blocked by Supabase RLS (0 rows removed — rolled back). Add a FOR DELETE policy on public.blog_comments for authenticated users."
        );
      } else {
        setIsError(false);
        setMessage("Deleted entry from blog_comments.");
        setTimeout(() => setMessage(""), 3000);
      }
    } catch (err: any) {
      // Rollback on network error
      setCommentsList(prev);
      setIsError(true);
      setMessage("Failed to delete entry (rolled back): " + (err.message || err));
    }
  };

  const fetchBroadcastNotice = async () => {
    try {
      const { data, error } = await supabase
        .from("blog_comments")
        .select("content")
        .eq("post_slug", "__nexus_maintenance_notice__")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data && typeof data.content === "string") {
        setBroadcastMessage(data.content);
        return;
      }
    } catch {
      // Fallback to localStorage
    }
    if (typeof window !== "undefined") {
      const savedNotice = localStorage.getItem("nexus_maintenance_broadcast") || "";
      setBroadcastMessage(savedNotice);
    }
  };

  const fetchGithubRuns = async () => {
    setIsLoadingRuns(true);
    try {
      const res = await fetch("https://api.github.com/repos/developeradhi/blog/actions/runs?per_page=4");
      if (res.ok) {
        const data = await res.json();
        setGhRuns(data.workflow_runs || []);
      }
    } catch {
      // Ignore network errors
    } finally {
      setIsLoadingRuns(false);
    }
  };

  const triggerGithubDeploy = async () => {
    const token = ghToken.trim();
    if (!token) {
      setIsError(true);
      setMessage("Enter a GitHub Personal Access Token (with Actions write scope) to trigger a 1-click rebuild.");
      return;
    }

    if (typeof window !== "undefined") {
      localStorage.setItem("nexus_gh_pat", token);
    }

    setIsTriggeringDeploy(true);
    setMessage("");
    setIsError(false);

    try {
      const res = await fetch(
        "https://api.github.com/repos/developeradhi/blog/actions/workflows/nextjs.yml/dispatches",
        {
          method: "POST",
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ref: "main" }),
        }
      );

      if (res.status === 204 || res.ok) {
        setIsError(false);
        setMessage("GitHub Actions rebuild triggered on main! Status will refresh shortly.");
        setTimeout(fetchGithubRuns, 3500);
        setTimeout(() => setMessage(""), 4500);
      } else {
        const errData = await res.json().catch(() => ({}));
        setIsError(true);
        setMessage(`GitHub dispatch failed (${res.status}): ${errData.message || "Check token permissions."}`);
      }
    } catch (err: any) {
      setIsError(true);
      setMessage("Failed to reach GitHub API: " + (err.message || err));
    } finally {
      setIsTriggeringDeploy(false);
    }
  };

  // ----------------------------------------------------
  // TELEMETRY & SETTINGS
  // ----------------------------------------------------
  const pingDatabase = async () => {
    setIsPingingDb(true);
    const start = performance.now();
    try {
      await supabase.from("site_settings").select("id").limit(1);
      setDbLatency(Math.round(performance.now() - start));
    } catch {
      setDbLatency(null);
    } finally {
      setIsPingingDb(false);
    }
  };

  const fetchPosts = async () => {
    const { data } = await supabase
      .from("blog_posts")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setExistingPosts(data);
  };

  const fetchSettings = async () => {
    const { data } = await supabase
      .from("site_settings")
      .select("*")
      .eq("id", 1)
      .single();
    if (data) {
      setMaintenanceMode(Boolean(data.is_maintenance_mode));
      setBlogMaintenanceMode(Boolean(data.blog_maintenance_mode));
    }
  };

  const checkTotpEnrolled = async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    const verified = (data?.totp || []).filter((f: any) => f.status === "verified");
    setTotpEnrolled(verified.length > 0);
  };

  const fetchMediaAssets = async () => {
    setIsLoadingMedia(true);
    try {
      const [{ data: postsAssets, error: postsErr }, { data: rootAssets, error: rootErr }] =
        await Promise.all([
          supabase.storage.from("assets").list("posts", {
            limit: 100,
            sortBy: { column: "created_at", order: "desc" },
          }),
          supabase.storage.from("assets").list("", {
            limit: 100,
            sortBy: { column: "created_at", order: "desc" },
          }),
        ]);

      if (
        postsErr?.message?.toLowerCase().includes("bucket") ||
        rootErr?.message?.toLowerCase().includes("bucket")
      ) {
        setBucketMissing(true);
        setMediaAssets([]);
        setStorageCount(0);
        return;
      }

      setBucketMissing(false);

      const formattedAssets: any[] = [];

      (postsAssets || []).forEach((item) => {
        if (item.name && !item.name.startsWith(".")) {
          const { data: pubData } = supabase.storage.from("assets").getPublicUrl(`posts/${item.name}`);
          formattedAssets.push({
            name: item.name,
            path: `posts/${item.name}`,
            url: pubData.publicUrl,
            size: item.metadata?.size || 0,
            updated_at: item.updated_at || item.created_at,
          });
        }
      });

      (rootAssets || []).forEach((item) => {
        if (item.name && !item.name.startsWith(".") && item.id) {
          const { data: pubData } = supabase.storage.from("assets").getPublicUrl(item.name);
          formattedAssets.push({
            name: item.name,
            path: item.name,
            url: pubData.publicUrl,
            size: item.metadata?.size || 0,
            updated_at: item.updated_at || item.created_at,
          });
        }
      });

      setMediaAssets(formattedAssets);
      setStorageCount(formattedAssets.length);
    } catch {
      // Graceful fallback
    } finally {
      setIsLoadingMedia(false);
    }
  };

  // ----------------------------------------------------
  // GROUP A: MARKDOWN SNIPPETS & FORMATTING TOOLBAR
  // ----------------------------------------------------
  const insertSnippet = (before: string, after: string = "", placeholder: string = "") => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setContent((prev) => prev + before + placeholder + after);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const current = textarea.value;
    const selected = current.substring(start, end) || placeholder;

    const replacement = before + selected + after;
    const nextText = current.substring(0, start) + replacement + current.substring(end);
    setContent(nextText);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 40);
  };

  const insertCodeBlock = (lang: string) => {
    const snippet = `\n\`\`\`${lang}\n// Technical implementation\nfunction executeTask() {\n  return true;\n}\n\`\`\`\n`;
    insertSnippet(snippet, "", "");
  };

  const insertCallout = (type: "NOTE" | "TIP" | "IMPORTANT" | "WARNING" | "CAUTION") => {
    const callout = `\n> [!${type}]\n> Describe critical architectural consideration here.\n`;
    insertSnippet(callout, "", "");
  };

  const insertTableSnippet = () => {
    const table = `\n| Metric | Baseline | Optimized | Delta |\n| :--- | :--- | :--- | :--- |\n| TTFB | 420ms | 18ms | -95.7% |\n| FCP | 1.2s | 0.2s | -83.3% |\n| Bundle Size | 380kB | 42kB | -88.9% |\n`;
    insertSnippet(table, "", "");
  };

  const insertKaTeXSnippet = () => {
    const formula = `\n$$\n\\mathcal{L}_{\\text{total}} = \\sum_{i=1}^N \\left( y_i - f(x_i) \\right)^2 + \\lambda \\| \\mathbf{w} \\|_2^2\n$$\n`;
    insertSnippet(formula, "", "");
  };

  // ----------------------------------------------------
  // GROUP A: IMPORT & EXPORT MARKDOWN (.md)
  // ----------------------------------------------------
  const exportArticle = () => {
    if (!title && !content) {
      setIsError(true);
      setMessage("Cannot export an empty article. Enter title or content first.");
      return;
    }

    const cleanSlug = slug || "untitled-article";
    const headerMeta = [
      "---",
      `title: "${title.replace(/"/g, '\\"')}"`,
      `slug: "${cleanSlug}"`,
      `excerpt: "${excerpt.replace(/"/g, '\\"')}"`,
      `published: ${isPublished}`,
      `tags: [${tags.map((t) => `"${t}"`).join(", ")}]`,
      `date: "${new Date().toISOString()}"`,
      "---",
      "",
      content,
    ].join("\n");

    const blob = new Blob([headerMeta], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${cleanSlug}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setMessage(`Article exported as "${cleanSlug}.md"!`);
    setIsError(false);
    setTimeout(() => setMessage(""), 3500);
  };

  const formatPlainTextToPost = (rawText: string) => {
    const normalized = rawText.replace(/\r\n/g, "\n").trim();
    if (!normalized) return "";

    const lines = normalized.split("\n");
    const nonEmptyLines = lines.map((l) => l.trim()).filter(Boolean);

    // Auto-fill Title & Slug if empty using the first non-empty line
    let startIdx = 0;
    if (!title.trim() && nonEmptyLines.length > 0 && nonEmptyLines[0].length <= 120) {
      const candidateTitle = nonEmptyLines[0].replace(/^#+\s*/, "").trim();
      setTitle(candidateTitle);
      if (!slug.trim()) {
        setSlug(
          candidateTitle
            .toLowerCase()
            .replace(/[^\w\s-]/g, "")
            .replace(/[\s_-]+/g, "-")
            .replace(/^-+|-+$/g, "")
        );
      }
      // Consume first line from body only when followed by more lines
      const firstLineIdx = lines.findIndex((l) => l.trim() === nonEmptyLines[0]);
      if (nonEmptyLines.length > 1 && firstLineIdx >= 0) {
        startIdx = firstLineIdx + 1;
      }
    }

    const bodyLines = lines.slice(startIdx);
    const out: string[] = [];

    for (const rawLine of bodyLines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        out.push("");
        continue;
      }
      // Convert Unicode bullets (•, ▪, ▸, ◦) to standard list items
      if (/^[•▪▸◦]\s*/.test(trimmed)) {
        out.push(`- ${trimmed.replace(/^[•▪▸◦]\s*/, "")}`);
        continue;
      }
      // Auto-link bare URLs
      const linked = trimmed.replace(
        /(^|\s)(https?:\/\/[^\s)]+)/g,
        "$1[$2]($2)"
      );
      out.push(linked);
    }

    const formatted = out.join("\n").replace(/\n{3,}/g, "\n\n").trim();

    // Auto-fill excerpt if empty
    if (!excerpt.trim() && formatted) {
      const plainSummary = formatted
        .replace(/[#>*_`]/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 160);
      setExcerpt(plainSummary);
    }

    return formatted;
  };

  const handleAutoFormatText = () => {
    if (!content.trim()) {
      setIsError(true);
      setMessage("Paste or type some text in the editor first.");
      return;
    }
    const formatted = formatPlainTextToPost(content);
    setContent(formatted);
    setIsError(false);
    setMessage("Plain text formatted into a clean post (title, slug, excerpt & bullets updated).");
    setTimeout(() => setMessage(""), 4000);
  };

  const handleImportMarkdown = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const rawInput = event.target?.result as string;
      if (!rawInput) return;
      const raw = rawInput.replace(/\r\n/g, "\n");
      const isPlainTxt = /\.txt$/i.test(file.name);

      // Extract frontmatter if present
      const fmMatch = !isPlainTxt ? raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/) : null;

      if (fmMatch) {
        const fmText = fmMatch[1];
        const bodyContent = fmMatch[2].trim();

        // Extract title
        const titleMatch = fmText.match(/title:\s*["']?(.*?)["']?$/m);
        if (titleMatch?.[1]) setTitle(titleMatch[1]);

        // Extract slug
        const slugMatch = fmText.match(/slug:\s*["']?(.*?)["']?$/m);
        if (slugMatch?.[1]) setSlug(slugMatch[1]);

        // Extract excerpt
        const excerptMatch = fmText.match(/excerpt:\s*["']?(.*?)["']?$/m);
        if (excerptMatch?.[1]) setExcerpt(excerptMatch[1]);

        // Extract published status
        const pubMatch = fmText.match(/published:\s*(true|false)/i);
        if (pubMatch) setIsPublished(pubMatch[1].toLowerCase() === "true");

        // Extract tags
        const tagsMatch = fmText.match(/tags:\s*\[(.*?)\]/);
        if (tagsMatch?.[1]) {
          const parsedTags = tagsMatch[1]
            .split(",")
            .map((t) => t.replace(/['"]/g, "").trim())
            .filter(Boolean);
          if (parsedTags.length > 0) setTags(parsedTags);
        }

        setContent(bodyContent);
      } else if (isPlainTxt) {
        const formatted = formatPlainTextToPost(raw);
        setContent(formatted);
      } else {
        // Raw markdown without frontmatter
        const firstH1 = raw.match(/^#\s+(.+)$/m);
        if (firstH1?.[1] && !title) {
          setTitle(firstH1[1]);
          if (!slug) {
            setSlug(
              firstH1[1]
                .toLowerCase()
                .trim()
                .replace(/[^\w\s-]/g, "")
                .replace(/[\s_-]+/g, "-")
            );
          }
        }
        setContent(raw);
      }

      setIsError(false);
      setMessage(`Successfully imported "${file.name}"!`);
      setTimeout(() => setMessage(""), 4000);
      if (mdImportInputRef.current) mdImportInputRef.current.value = "";
    };
    reader.readAsText(file);
  };

  // ----------------------------------------------------
  // GROUP A: MEDIA LIBRARY MANAGEMENT
  // ----------------------------------------------------
  const compressImageToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxWidth = 1200;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const webp = canvas.toDataURL("image/webp", 0.82);
          resolve(webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = () => reject(new Error("Invalid image file"));
        img.src = String(reader.result);
      };
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(file);
    });

  const uploadToAssetsOrInline = async (file: File): Promise<{ url: string; viaStorage: boolean }> => {
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `posts/${Date.now()}_${cleanName}`;

    let { data, error } = await supabase.storage.from("assets").upload(path, file, {
      cacheControl: "3600",
      upsert: false,
    });

    if (error && error.message?.toLowerCase().includes("bucket")) {
      try {
        await supabase.storage.createBucket("assets", { public: true });
        const retry = await supabase.storage.from("assets").upload(path, file, {
          cacheControl: "3600",
          upsert: false,
        });
        data = retry.data;
        error = retry.error;
      } catch {
        // Fallback to inline compressed image below
      }
    }

    if (!error && data) {
      const { data: publicData } = supabase.storage.from("assets").getPublicUrl(data.path);
      return { url: publicData.publicUrl, viaStorage: true };
    }

    const inlineUrl = await compressImageToDataUrl(file);
    return { url: inlineUrl, viaStorage: false };
  };

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingAsset(true);
    setMessage("");

    try {
      const { url, viaStorage } = await uploadToAssetsOrInline(file);
      const altText = file.name.replace(/\.[^/.]+$/, "");
      if (viaStorage) {
        setIsError(false);
        setMessage(`Uploaded "${file.name}" to storage.`);
        fetchMediaAssets();
      } else {
        setMediaAssets((prev) => [
          {
            name: file.name,
            path: `local/${Date.now()}_${file.name}`,
            url,
            size: file.size,
            updated_at: new Date().toISOString(),
            local: true,
          },
          ...prev,
        ]);
        setStorageCount((prev) => prev + 1);
        setIsError(false);
        setMessage(`"${file.name}" ready! Click "+Insert" or "Copy MD" to use it in your post.`);
        navigator.clipboard?.writeText(`![${altText}](${url})`).catch(() => {});
      }
      setTimeout(() => setMessage(""), 4500);
    } catch (err: any) {
      setIsError(true);
      setMessage("Upload error: " + (err.message || err));
    } finally {
      setIsUploadingAsset(false);
      if (mediaAssetInputRef.current) mediaAssetInputRef.current.value = "";
    }
  };

  const handleDeleteAsset = async (assetPath: string, assetName: string) => {
    if (!confirm(`Delete asset "${assetName}"?`)) return;
    if (assetPath.startsWith("local/")) {
      setMediaAssets((prev) => prev.filter((a) => a.path !== assetPath));
      setStorageCount((prev) => Math.max(0, prev - 1));
      return;
    }
    try {
      const { error } = await supabase.storage.from("assets").remove([assetPath]);
      if (error) {
        alert("Failed to delete asset: " + error.message);
      } else {
        setMediaAssets((prev) => prev.filter((a) => a.path !== assetPath));
        setStorageCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err: any) {
      alert("Error deleting asset: " + (err.message || err));
    }
  };

  // In-composer image upload
  const handleComposerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    setMessage("");

    try {
      const { url, viaStorage } = await uploadToAssetsOrInline(file);
      const altText = file.name.replace(/\.[^/.]+$/, "");
      insertSnippet(`\n![${altText}](${url})\n`, "", "");
      setIsError(false);
      setMessage(
        viaStorage
          ? "Image uploaded and inserted into post."
          : "Image compressed and embedded directly into post."
      );
      if (viaStorage) fetchMediaAssets();
      setTimeout(() => setMessage(""), 4000);
    } catch (err: any) {
      setIsError(true);
      setMessage("Upload error: " + (err.message || err));
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleInsertImageUrl = () => {
    const url = prompt("Paste image URL (https://...):");
    if (!url || !url.trim()) return;
    const alt = prompt("Alt text (optional):", "image") || "image";
    insertSnippet(`\n![${alt.trim()}](${url.trim()})\n`, "", "");
  };

  // ----------------------------------------------------
  // GROUP B: TAGS & TAXONOMY MANAGEMENT
  // ----------------------------------------------------
  const addTag = (newTag: string) => {
    const clean = newTag.trim().replace(/^#/, "");
    if (!clean) return;
    if (!tags.includes(clean)) {
      setTags([...tags, clean]);
    }
    setTagInput("");
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(tagInput);
    }
  };

  // ----------------------------------------------------
  // GROUP B: SAVE ARTICLE (SAFE UPSERT WITH DRAFT/PUBLISHED)
  // ----------------------------------------------------
  const handleSave = async (overridePublished?: boolean) => {
    const targetPublished = overridePublished !== undefined ? overridePublished : isPublished;
    if (overridePublished !== undefined) {
      setIsPublished(overridePublished);
    }

    const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-");
    const cleanTitle = title.trim();
    const cleanContent = content.trim();

    if (!cleanSlug || !cleanTitle || !cleanContent) {
      setIsError(true);
      return setMessage("Missing required fields: Slug, Title, and Content are required.");
    }

    setIsSaving(true);
    setIsError(false);
    setMessage("");

    try {
      const nowIso = new Date().toISOString();

      const { data: existing } = await supabase
        .from("blog_posts")
        .select("created_at")
        .eq("slug", cleanSlug)
        .maybeSingle();

      // Embed tags cleanly in content metadata comment so no schema conflicts occur
      let contentWithTags = cleanContent;
      if (tags.length > 0) {
        const metaTagComment = `<!-- meta-tags: ${tags.join(", ")} -->\n`;
        if (!contentWithTags.includes("<!-- meta-tags:")) {
          contentWithTags = metaTagComment + contentWithTags;
        } else {
          contentWithTags = contentWithTags.replace(/<!-- meta-tags: .*? -->\n?/, metaTagComment);
        }
      }

      const parsedCustomDate = customPublishDate
        ? new Date(customPublishDate)
        : null;
      const isFutureSchedule =
        Boolean(parsedCustomDate && !Number.isNaN(parsedCustomDate.getTime()) && parsedCustomDate.getTime() > Date.now());
      const effectiveCreatedAt =
        parsedCustomDate && !Number.isNaN(parsedCustomDate.getTime())
          ? parsedCustomDate.toISOString()
          : existing?.created_at || nowIso;

      const payload = {
        slug: cleanSlug,
        title: cleanTitle,
        excerpt: excerpt.trim() || cleanTitle,
        content: contentWithTags,
        published: targetPublished,
        created_at: effectiveCreatedAt,
        updated_at: nowIso,
      };

      const isRenamingSlug = Boolean(originalSlug && originalSlug !== cleanSlug);
      const { error } = isRenamingSlug
        ? await supabase
            .from("blog_posts")
            .update(payload)
            .eq("slug", originalSlug!)
        : await supabase
            .from("blog_posts")
            .upsert(payload, { onConflict: "slug" });

      if (error) {
        setIsError(true);
        setMessage("Database error: " + error.message);
      } else {
        setOriginalSlug(cleanSlug);
        setIsError(false);
        setMessage(
          isRenamingSlug
            ? `Post updated and URL slug renamed from "${originalSlug}" to "${cleanSlug}".`
            : targetPublished
              ? isFutureSchedule && parsedCustomDate
                ? `Post scheduled for ${parsedCustomDate.toLocaleString()}. It will appear automatically at that time.`
                : "Article successfully published! Visible on live journal."
              : "Draft saved securely. (Hidden from public listings)"
        );
        try { localStorage.removeItem("nexus_editor_autosave"); } catch {}
        setIsDirty(false);
        setAutosavedAt(null);
        setRecoverableDraft(null);
        fetchPosts();
        setTimeout(() => setMessage(""), 4000);
      }
    } catch (err: any) {
      setIsError(true);
      setMessage("Failed to save post: " + (err.message || err));
    } finally {
      setIsSaving(false);
    }
  };

  const togglePublishPost = async (postSlug: string, currentPublished: boolean) => {
    const nextStatus = !currentPublished;
    const prevPosts = existingPosts;

    // Optimistic UI update
    setExistingPosts((curr) =>
      curr.map((p) =>
        p.slug === postSlug ? { ...p, published: nextStatus, updated_at: new Date().toISOString() } : p
      )
    );
    setMessage(`Post "${postSlug}" ${nextStatus ? "published to live journal!" : "moved to drafts."}`);
    setIsError(false);

    try {
      const { data, error } = await supabase
        .from("blog_posts")
        .update({ published: nextStatus, updated_at: new Date().toISOString() })
        .eq("slug", postSlug)
        .select("slug");

      if (error || !data || data.length === 0) {
        // Rollback on failure or silent RLS 0-row block
        setExistingPosts(prevPosts);
        setIsError(true);
        setMessage(
          error
            ? "Failed to update status (rolled back): " + error.message
            : "Update blocked by Supabase RLS (0 rows updated — rolled back). Check FOR UPDATE policy on public.blog_posts."
        );
      } else {
        setTimeout(() => setMessage(""), 3500);
      }
    } catch (err: any) {
      // Rollback on network error
      setExistingPosts(prevPosts);
      setIsError(true);
      setMessage("Failed to update status (rolled back): " + (err.message || err));
    }
  };

  const handleDelete = async (deleteSlug: string) => {
    if (!confirm(`Delete post "${deleteSlug}"? This cannot be undone.`)) return;
    const prevPosts = existingPosts;

    // Optimistic UI update
    setExistingPosts((curr) => curr.filter((p) => p.slug !== deleteSlug));

    try {
      const { data, error } = await supabase
        .from("blog_posts")
        .delete()
        .eq("slug", deleteSlug)
        .select("slug");
      if (error || !data || data.length === 0) {
        // Rollback on failure or silent RLS 0-row block
        setExistingPosts(prevPosts);
        setIsError(true);
        setMessage(
          error
            ? "Failed to delete post (rolled back): " + error.message
            : "Delete blocked by Supabase RLS (0 rows removed — rolled back). Check FOR DELETE policy on public.blog_posts."
        );
      } else if (slug === deleteSlug) {
        setSlug("");
        setTitle("");
        setExcerpt("");
        setContent("");
      }
    } catch (err: any) {
      // Rollback on network error
      setExistingPosts(prevPosts);
      setIsError(true);
      setMessage("Failed to delete post (rolled back): " + (err.message || err));
    }
  };

  const loadPostForEdit = (post: any) => {
    setSlug(post.slug);
    setOriginalSlug(post.slug);
    setTitle(post.title || "");
    setExcerpt(post.excerpt || "");
    setIsPublished(post.published !== false);

    // Extract tags from content comment if present
    const rawContent = post.content || "";
    const tagsMatch = rawContent.match(/<!-- meta-tags: (.*?) -->/);
    if (tagsMatch?.[1]) {
      const parsedTags = tagsMatch[1]
        .split(",")
        .map((t: string) => t.trim())
        .filter(Boolean);
      setTags(parsedTags);
    } else {
      setTags(["Engineering"]);
    }

    setContent(rawContent.replace(/<!-- meta-tags: .*? -->\n?/, ""));
    setActiveTab("write");

    if (post.published === false) {
      setMessage(`Post "${post.slug}" is currently saved as a Draft. Click 'Publish to Journal' to make it live.`);
      setIsError(false);
    } else {
      setMessage(`Editing "${post.slug}". Click 'Publish to Journal' to update.`);
      setIsError(false);
    }
  };

  // ----------------------------------------------------
  // GROUP C: SYSTEM CONTROL & MAINTENANCE BROADCASTER
  // ----------------------------------------------------
  const toggleSwitch = async (type: "portfolio" | "blog") => {
    const isPort = type === "portfolio";
    const current = isPort ? maintenanceMode : blogMaintenanceMode;
    const next = !current;
    const updatePayload = isPort
      ? { is_maintenance_mode: next }
      : { blog_maintenance_mode: next };

    // Optimistic UI update
    if (isPort) setMaintenanceMode(next);
    else setBlogMaintenanceMode(next);

    try {
      const { data, error } = await supabase
        .from("site_settings")
        .update(updatePayload)
        .eq("id", 1)
        .select("id");
      if (error || !data || data.length === 0) {
        // Rollback on failure or silent RLS 0-row block
        if (isPort) setMaintenanceMode(current);
        else setBlogMaintenanceMode(current);
        setIsError(true);
        setMessage(
          error
            ? "Error updating site setting (rolled back): " + error.message
            : "Update blocked by Supabase RLS (0 rows updated — rolled back). Check FOR UPDATE policy on public.site_settings."
        );
      }
    } catch (err: any) {
      // Rollback on network error
      if (isPort) setMaintenanceMode(current);
      else setBlogMaintenanceMode(current);
      setIsError(true);
      setMessage("Error updating site setting (rolled back): " + (err.message || err));
    }
  };

  const saveBroadcastNotice = async () => {
    setIsSavingNotice(true);
    const trimmed = broadcastMessage.trim();
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem("nexus_maintenance_broadcast", trimmed);
      }

      const { data: existingNotice } = await supabase
        .from("blog_comments")
        .select("id")
        .eq("post_slug", "__nexus_maintenance_notice__")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const { data: savedNotice, error } = existingNotice?.id
        ? await supabase
            .from("blog_comments")
            .update({
              content: trimmed,
              created_at: new Date().toISOString(),
            })
            .eq("id", existingNotice.id)
            .select("id")
        : await supabase
            .from("blog_comments")
            .insert([
              {
                post_slug: "__nexus_maintenance_notice__",
                user_name: "Nexus OS",
                content: trimmed,
              },
            ])
            .select("id");

      if (error || !savedNotice || savedNotice.length === 0) {
        setIsError(true);
        setMessage(
          error
            ? "Database broadcast failed: " + error.message
            : "Broadcast blocked by Supabase RLS (0 rows saved). Add FOR UPDATE / FOR INSERT policy on public.blog_comments for authenticated users."
        );
      } else {
        fetchComments();
        setIsError(false);
        setMessage(
          trimmed
            ? "Maintenance announcement broadcasted globally to both Portfolio & Blog!"
            : "Custom maintenance notice cleared. Reverted to default message."
        );
      }
      setTimeout(() => setMessage(""), 4000);
    } catch (err: any) {
      setIsError(true);
      setMessage("Broadcast error: " + (err.message || err));
    } finally {
      setIsSavingNotice(false);
    }
  };

  // ----------------------------------------------------
  // 2FA TOTP MANAGEMENT
  // ----------------------------------------------------
  const startTotpEnrollment = async () => {
    setTotpLoading(true);
    setTotpMessage("");

    try {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      if (factors?.totp) {
        for (const factor of factors.totp) {
          if ((factor as any).status !== "verified") {
            try {
              await supabase.auth.mfa.unenroll({ factorId: factor.id });
            } catch {}
          }
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Nexus Admin 2FA",
      });

      if (error) {
        setTotpMessage("Enrollment error: " + error.message);
        setTotpLoading(false);
        return;
      }

      if (data) {
        setTotpQR(data.totp.qr_code);
        setTotpSecret(data.totp.secret);
        setTotpFactorId(data.id);
      }
    } catch (err: any) {
      setTotpMessage("Enrollment failed: " + (err.message || err));
    }
    setTotpLoading(false);
  };

  const verifyTotpEnrollment = async () => {
    if (!totpVerifyCode || totpVerifyCode.length !== 6) {
      setTotpMessage("Please enter a valid 6-digit code.");
      return;
    }

    setTotpLoading(true);
    setTotpMessage("");

    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: totpFactorId,
        code: totpVerifyCode.trim(),
      });

      if (!error) {
        setTotpEnrolled(true);
        setTotpQR("");
        setTotpSecret("");
        setTotpVerifyCode("");
        setTotpMessage("2FA successfully enabled and enforced!");
      } else {
        setTotpMessage("Verification error: " + error.message);
      }
    } catch (err: any) {
      setTotpMessage("Verification failed: " + (err.message || err));
    }
    setTotpLoading(false);
  };

  const unenrollTotp = async () => {
    if (!confirm("Are you sure you want to reset 2FA? You will need to re-scan the QR code.")) return;
    setTotpLoading(true);
    try {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      if (factors?.totp) {
        for (const f of factors.totp) {
          try {
            await supabase.auth.mfa.unenroll({ factorId: f.id });
          } catch {}
        }
      }
      setTotpEnrolled(false);
      setTotpQR("");
      setTotpSecret("");
      setTotpVerifyCode("");
      setTotpMessage("2FA reset. You can now enroll a new authenticator.");
    } catch (err: any) {
      setTotpMessage("Error resetting 2FA: " + err.message);
    }
    setTotpLoading(false);
  };

  // Editor stats
  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  const charCount = content.length;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200)) + " min read";

  // Filter posts
  const filteredPosts = existingPosts.filter((p) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      (p.title || "").toLowerCase().includes(q) || (p.slug || "").toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (postFilter === "published") return p.published !== false;
    if (postFilter === "drafts") return p.published === false;
    return true;
  });

  const publishedCount = existingPosts.filter((p) => p.published !== false).length;
  const draftCount = existingPosts.filter((p) => p.published === false).length;

  return (
    <div className="flex flex-col lg:flex-row min-h-[88vh] bg-zinc-950 text-zinc-300 border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
      {/* SIDEBAR NAVIGATION */}
      <aside className="w-full lg:w-64 bg-zinc-900/60 border-r border-white/5 flex flex-col p-5 sm:p-6 justify-between flex-shrink-0">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div className="w-8 h-8 bg-white text-black flex items-center justify-center font-extrabold rounded-lg shadow-lg shadow-white/10">
              N
            </div>
            <div>
              <h2 className="font-bold text-white tracking-tight leading-tight">Nexus OS</h2>
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">Control Center</p>
            </div>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {[
              { id: "write", label: "Write Post", icon: PenLine },
              { id: "manage", label: "Manage Posts", icon: Files, badge: existingPosts.length },
              { id: "comments", label: "Comments", icon: MessageSquare, badge: commentsList.length },
              { id: "media", label: "Media Library", icon: ImageIcon, badge: storageCount },
              { id: "system", label: "System Control", icon: Sliders },
              { id: "security", label: "Security & 2FA", icon: ShieldCheck },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as any)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                    isActive
                      ? "bg-white/10 text-white font-semibold shadow-inner"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={16} className={isActive ? "text-white" : "text-zinc-500"} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && (
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-white/5 text-zinc-400 border border-white/5">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Live Telemetry Sidebar Card */}
        <div className="pt-6 border-t border-white/5 mt-6 lg:mt-auto space-y-3">
          <div className="bg-black/40 border border-white/5 rounded-xl p-3">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1.5">
              <span className="flex items-center gap-1.5 font-mono text-[11px]">
                <Activity size={12} className="text-emerald-400" />
                DB Latency
              </span>
              <button
                onClick={pingDatabase}
                disabled={isPingingDb}
                className="hover:text-white transition-colors"
                title="Ping Database"
              >
                <RefreshCw size={11} className={isPingingDb ? "animate-spin text-indigo-400" : ""} />
              </button>
            </div>
            <div className="font-mono text-sm font-bold text-white flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
              <span>{dbLatency !== null ? `${dbLatency}ms` : "Operational"}</span>
            </div>
          </div>

          <button
            onClick={async () => {
              await supabase.auth.signOut();
              if (onLogout) onLogout();
            }}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <LogOut size={14} />
            <span>Secure Logout</span>
          </button>
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <main className="flex-1 min-w-0 p-4 sm:p-8 lg:p-10 flex flex-col bg-zinc-950 overflow-y-auto overflow-x-hidden">
        {/* Top Status HUD */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          <div className="bg-zinc-900/50 border border-white/5 rounded-xl p-3.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
              Articles
            </div>
            <div className="text-xl font-bold text-white font-mono flex items-center gap-2">
              <span>{existingPosts.length}</span>
              <span className="text-xs font-normal text-zinc-500">
                ({publishedCount} pub, {draftCount} draft)
              </span>
            </div>
          </div>

          <div className="bg-zinc-900/50 border border-white/5 rounded-xl p-3.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
              Portfolio
            </div>
            <div className="text-sm font-semibold flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${maintenanceMode ? "bg-amber-400" : "bg-emerald-400"}`} />
              <span className={maintenanceMode ? "text-amber-400" : "text-emerald-400"}>
                {maintenanceMode ? "Maintenance" : "Public"}
              </span>
            </div>
          </div>

          <div className="bg-zinc-900/50 border border-white/5 rounded-xl p-3.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
              Journal
            </div>
            <div className="text-sm font-semibold flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${blogMaintenanceMode ? "bg-amber-400" : "bg-emerald-400"}`} />
              <span className={blogMaintenanceMode ? "text-amber-400" : "text-emerald-400"}>
                {blogMaintenanceMode ? "Maintenance" : "Public"}
              </span>
            </div>
          </div>

          <div className="bg-zinc-900/50 border border-white/5 rounded-xl p-3.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
              Security
            </div>
            <div className="text-sm font-semibold text-zinc-300 flex items-center gap-1.5">
              <ShieldCheck size={14} className={totpEnrolled ? "text-emerald-400" : "text-amber-400"} />
              <span>{totpEnrolled ? "2FA Active" : "1FA Only"}</span>
            </div>
          </div>
        </div>

        {/* Global Feedback Banner */}
        {message && (
          <div
            className={`mb-6 p-3.5 rounded-xl text-sm font-medium border flex items-center justify-between gap-2.5 transition-all ${
              isError
                ? "bg-red-500/10 border-red-500/20 text-red-400"
                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
            }`}
          >
            <div className="flex items-center gap-2">
              {isError ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
              <span>{message}</span>
            </div>
            <button onClick={() => setMessage("")} className="hover:opacity-75">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Command Center Overview Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-6">
          <button
            type="button"
            onClick={() => setActiveTab("manage")}
            className="text-left bg-zinc-900/60 hover:bg-zinc-900 border border-white/5 hover:border-white/15 rounded-xl p-3 transition-colors"
          >
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Published</div>
            <div className="text-xl font-bold text-white mt-0.5 tabular-nums">{publishedCount}</div>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("manage")}
            className="text-left bg-zinc-900/60 hover:bg-zinc-900 border border-white/5 hover:border-white/15 rounded-xl p-3 transition-colors"
          >
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Drafts</div>
            <div className="text-xl font-bold text-amber-400 mt-0.5 tabular-nums">{draftCount}</div>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("comments")}
            className="text-left bg-zinc-900/60 hover:bg-zinc-900 border border-white/5 hover:border-white/15 rounded-xl p-3 transition-colors"
          >
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Comments</div>
            <div className="text-xl font-bold text-white mt-0.5 tabular-nums">{commentsList.length}</div>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("system")}
            className="text-left bg-zinc-900/60 hover:bg-zinc-900 border border-white/5 hover:border-white/15 rounded-xl p-3 transition-colors"
          >
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Sites</div>
            <div className={`text-sm font-bold mt-1.5 ${maintenanceMode || blogMaintenanceMode ? "text-amber-400" : "text-emerald-400"}`}>
              {maintenanceMode || blogMaintenanceMode ? "Maintenance" : "All Live"}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("security")}
            className="col-span-2 sm:col-span-1 text-left bg-zinc-900/60 hover:bg-zinc-900 border border-white/5 hover:border-white/15 rounded-xl p-3 transition-colors"
          >
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Session</div>
            <div className="flex items-center justify-between mt-1">
              <span className={`text-xs font-bold ${totpEnrolled ? "text-emerald-400" : "text-amber-400"}`}>
                {totpEnrolled ? "AAL2" : "AAL1"}
              </span>
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums">{formattedIdleTimer}</span>
            </div>
          </button>
        </div>

        {/* ========================================================================= */}
        {/* TAB: WRITE POST (COMPOSER WITH GROUPS A & B SUPERPOWERS)                  */}
        {/* ========================================================================= */}
        {activeTab === "write" && (
          <div className="flex-1 flex flex-col">
            {/* Top Composer Header & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Article Composer</h1>
                <p className="text-xs text-zinc-500 mt-1">
                  Write or paste plain text, format automatically, and publish. Shortcuts: <code className="font-mono text-zinc-400">Ctrl+S</code> draft &middot; <code className="font-mono text-zinc-400">Ctrl+Shift+P</code> publish.
                  {autosavedAt && <span className="ml-2 text-emerald-400 font-mono">Autosaved {autosavedAt}</span>}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Draft / Published Toggle (Group B) */}
                <button
                  type="button"
                  onClick={() => setIsPublished(!isPublished)}
                  className={`ui-toggle-squash flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-all ${
                    isPublished
                      ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                      : "bg-amber-500/15 border-amber-500/30 text-amber-400 hover:bg-amber-500/20"
                  }`}
                  title="Toggle Post Visibility"
                >
                  <span className={`w-2 h-2 rounded-full ${isPublished ? "bg-emerald-400" : "bg-amber-400"}`} />
                  <span>{isPublished ? "Status: Published" : "Status: Draft"}</span>
                </button>

                {/* Import .txt or .md File */}
                <input
                  type="file"
                  ref={mdImportInputRef}
                  onChange={handleImportMarkdown}
                  accept=".txt,.md,.markdown,text/plain,text/markdown"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => mdImportInputRef.current?.click()}
                  className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Import a plain .txt or .md file from your device"
                >
                  <Upload size={14} />
                  <span>Import .txt / .md</span>
                </button>

                {/* Auto-format pasted plain text */}
                <button
                  type="button"
                  onClick={handleAutoFormatText}
                  className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Convert pasted plain text into formatted paragraphs, bullets, links, title, slug & excerpt"
                >
                  <FileText size={14} />
                  <span>Format Text</span>
                </button>

                {/* Export .md File (Group A) */}
                <button
                  type="button"
                  onClick={exportArticle}
                  className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Export article as Markdown file"
                >
                  <Download size={14} />
                  <span className="hidden sm:inline">Export .md</span>
                </button>

                {/* Social Preview Simulator Toggle (Group B) */}
                <button
                  type="button"
                  onClick={() => setShowSocialPreview(!showSocialPreview)}
                  className={`px-3 py-2 border rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                    showSocialPreview
                      ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-300"
                      : "bg-zinc-900 hover:bg-zinc-800 border-white/10 text-zinc-300 hover:text-white"
                  }`}
                  title="Toggle Social & OpenGraph Card Preview"
                >
                  <Share2 size={14} />
                  <span className="hidden sm:inline">Social Card</span>
                </button>

                {/* Save as Draft Button */}
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  disabled={isSaving}
                  className="px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-amber-400 border border-amber-500/20 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  title="Save privately without publishing to live journal"
                >
                  <FileText size={13} />
                  <span>Save Draft</span>
                </button>

                {/* Primary Publish CTA */}
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  disabled={isSaving}
                  className="px-5 py-2 bg-emerald-400 hover:bg-emerald-300 text-black font-bold rounded-lg text-xs transition-colors disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                  title="Publish immediately to live journal"
                >
                  {isSaving ? <Loader2 size={15} className="animate-spin" /> : <PenLine size={15} />}
                  <span>Publish to Journal</span>
                </button>
              </div>
            </div>

            {/* Post Metadata Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                    URL Slug
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!title) return;
                      setSlug(
                        title
                          .toLowerCase()
                          .trim()
                          .replace(/[^\w\s-]/g, "")
                          .replace(/[\s_-]+/g, "-")
                          .replace(/^-+|-+$/g, "")
                      );
                    }}
                    disabled={!title}
                    className="text-[11px] font-mono text-indigo-400 hover:text-indigo-300 disabled:opacity-40"
                  >
                    Auto Generate
                  </button>
                </div>
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="the-great-migration"
                  className="w-full bg-zinc-900 border border-white/10 rounded-lg px-3.5 py-2.5 text-white font-mono text-sm focus:outline-none focus:border-white/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                  Post Title
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="The Architectural Evolution of Nexus"
                  className="w-full bg-zinc-900 border border-white/10 rounded-lg px-3.5 py-2.5 text-white font-medium text-sm focus:outline-none focus:border-white/30"
                />
              </div>
            </div>

            <div className="space-y-1.5 mb-4">
              <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                Excerpt (SEO Meta Description)
              </label>
              <textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                rows={2}
                placeholder="A concise summary of this technical write-up for search cards and RSS feeds..."
                className="w-full bg-zinc-900 border border-white/10 rounded-lg px-3.5 py-2 text-white text-sm focus:outline-none focus:border-white/30 resize-none"
              />
            </div>

            {/* Custom CMS Posting Options */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4 p-3.5 rounded-xl bg-zinc-900/50 border border-white/5">
              <div className="md:col-span-3 space-y-1">
                <label className="text-[10px] font-mono font-semibold text-zinc-400 uppercase tracking-wider">
                  Publish / Schedule
                </label>
                <input
                  type="datetime-local"
                  value={customPublishDate}
                  onChange={(e) => setCustomPublishDate(e.target.value)}
                  className="w-full bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-white/30"
                />
              </div>

              <div className="md:col-span-6 space-y-1">
                <label className="text-[10px] font-mono font-semibold text-zinc-400 uppercase tracking-wider">
                  Cover Image URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={coverImageUrl}
                    onChange={(e) => setCoverImageUrl(e.target.value)}
                    placeholder="https://example.com/cover.png"
                    className="flex-1 bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = coverImageUrl.trim();
                      if (!trimmed || !/^https?:\/\//i.test(trimmed)) return;
                      const alt = title.trim() || "Cover image";
                      setContent((prev) => `![${alt}](${trimmed})\n\n${prev}`);
                      setCoverImageUrl("");
                      setIsError(false);
                      setMessage("Cover image inserted at top of post.");
                      setTimeout(() => setMessage(""), 2500);
                    }}
                    disabled={!coverImageUrl.trim()}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-white/10 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-40 whitespace-nowrap"
                  >
                    Insert Cover
                  </button>
                </div>
              </div>

              <div className="md:col-span-3 flex items-end justify-between gap-2">
                <div className="text-[11px] font-mono text-zinc-400 leading-tight">
                  <div>{estimateReadingTime(content).words} words</div>
                  <div className="text-zinc-500">{estimateReadingTime(content).label}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isDirty && !confirm("Clear all editor fields and start a new post?")) return;
                    setSlug("");
                    setOriginalSlug(null);
                    setTitle("");
                    setExcerpt("");
                    setContent("");
                    setCustomPublishDate("");
                    setCoverImageUrl("");
                    setTags(["Engineering"]);
                    setIsPublished(true);
                    setIsDirty(false);
                    try { localStorage.removeItem("nexus_editor_autosave"); } catch {}
                  }}
                  className="px-2.5 py-1.5 bg-zinc-950 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-white/10 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap"
                >
                  New Post
                </button>
              </div>
            </div>

            {/* Group 1: Recoverable Autosaved Draft Banner */}
            {recoverableDraft && (
              <div className="mb-4 p-3 rounded-xl bg-zinc-900 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="text-zinc-300">
                  Unsaved local draft found: <strong className="text-white">{recoverableDraft.title || "Untitled"}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSlug(recoverableDraft.slug || "");
                      setTitle(recoverableDraft.title || "");
                      setExcerpt(recoverableDraft.excerpt || "");
                      setContent(recoverableDraft.content || "");
                      if (Array.isArray(recoverableDraft.tags)) setTags(recoverableDraft.tags);
                      if (typeof recoverableDraft.isPublished === "boolean") setIsPublished(recoverableDraft.isPublished);
                      setRecoverableDraft(null);
                    }}
                    className="px-3 py-1 bg-white text-black font-semibold rounded-md hover:bg-zinc-200 transition-colors"
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.removeItem("nexus_editor_autosave");
                      setRecoverableDraft(null);
                    }}
                    className="px-3 py-1 bg-white/5 text-zinc-400 hover:text-white rounded-md border border-white/10 transition-colors"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            {/* Group 3: Compact SEO Checklist */}
            <div className="mb-4 flex flex-wrap items-center gap-2 text-[11px] font-mono">
              {[
                { label: `Title ${title.trim().length}/60`, ok: title.trim().length >= 25 && title.trim().length <= 65 },
                { label: `Excerpt ${excerpt.trim().length}/160`, ok: excerpt.trim().length >= 80 && excerpt.trim().length <= 165 },
                { label: "Clean slug", ok: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim()) },
                { label: "Has image", ok: /!\[.*?\]\(.*?\)/.test(content) },
              ].map((check) => (
                <span
                  key={check.label}
                  className={`px-2.5 py-1 rounded-md border ${
                    check.ok
                      ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                      : "bg-zinc-900 border-white/10 text-zinc-500"
                  }`}
                >
                  {check.ok ? "✓ " : "○ "}
                  {check.label}
                </span>
              ))}
            </div>

            {/* Tags / Taxonomy Chip Selector (Group B) */}
            <div className="bg-zinc-900/40 border border-white/5 rounded-xl p-3.5 mb-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Tag size={13} className="text-indigo-400" />
                  Taxonomy & Tags
                </span>
                <span className="text-[11px] text-zinc-500 font-mono">Press Enter or Comma to add</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 bg-zinc-800 text-zinc-200 border border-white/10 px-2.5 py-1 rounded-md text-xs font-medium"
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      className="text-zinc-500 hover:text-white"
                      title={`Remove tag ${tag}`}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder="Add custom tag..."
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleTagKeyDown}
                  className="bg-transparent border-none text-xs text-white placeholder-zinc-500 focus:outline-none min-w-[120px]"
                />
              </div>

              {/* Tag Suggestions */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-zinc-500">
                <span>Quick Suggestions:</span>
                {[
                  "Architecture",
                  "Next.js",
                  "Supabase",
                  "PostgreSQL",
                  "Security",
                  "DevOps",
                  "Performance",
                  "TypeScript",
                  "Zero-Trust",
                ].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => addTag(s)}
                    disabled={tags.includes(s)}
                    className="hover:text-indigo-300 disabled:opacity-30 disabled:hover:text-zinc-500 transition-colors"
                  >
                    +{s}
                  </button>
                ))}
              </div>
            </div>

            {/* Social / OpenGraph Card Preview Drawer (Group B) */}
            {showSocialPreview && (
              <div className="mb-5 bg-zinc-900 border border-white/10 rounded-xl p-5 shadow-xl transition-all">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <Share2 size={16} className="text-indigo-400" />
                    <h3 className="font-bold text-white text-sm">Live Social / OpenGraph Simulator</h3>
                  </div>

                  <div className="flex items-center gap-1 bg-black/50 p-1 rounded-lg border border-white/5 text-xs">
                    {(["twitter", "linkedin", "discord"] as const).map((platform) => (
                      <button
                        key={platform}
                        onClick={() => setSocialPlatform(platform)}
                        className={`px-3 py-1 rounded capitalize font-medium transition-colors ${
                          socialPlatform === platform ? "bg-white/20 text-white" : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {platform === "twitter" ? "X / Twitter" : platform}
                      </button>
                    ))}
                  </div>
                </div>

                {/* X / Twitter Large Image Card */}
                {socialPlatform === "twitter" && (
                  <div className="max-w-md mx-auto bg-black border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl">
                    <div className="aspect-[1.91/1] bg-gradient-to-br from-zinc-900 via-indigo-950/40 to-black p-6 flex flex-col justify-between border-b border-zinc-800 relative">
                      <div className="flex items-center justify-between text-xs text-zinc-400 font-mono">
                        <span>blog.adhi.is-a.dev</span>
                        <span className="w-2 h-2 rounded-full bg-indigo-500" />
                      </div>
                      <div>
                        <h4 className="text-white font-bold text-lg leading-snug line-clamp-2">
                          {title || "Article Title Preview"}
                        </h4>
                        <p className="text-zinc-400 text-xs mt-1 line-clamp-2">
                          {excerpt || "Concise article summary displayed across social feeds."}
                        </p>
                      </div>
                      <div className="text-[10px] text-zinc-500 font-mono">Adarsh B A &bull; Engineering Journal</div>
                    </div>
                    <div className="p-3 bg-zinc-950 text-xs">
                      <div className="text-zinc-500 font-mono text-[10px]">blog.adhi.is-a.dev</div>
                      <div className="font-semibold text-zinc-200 truncate">{title || "Untitled Post"}</div>
                      <div className="text-zinc-400 text-[11px] truncate">{excerpt || "No description set"}</div>
                    </div>
                  </div>
                )}

                {/* LinkedIn Card */}
                {socialPlatform === "linkedin" && (
                  <div className="max-w-md mx-auto bg-[#1b1f23] border border-zinc-700/60 rounded-xl overflow-hidden shadow-2xl p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <img
                        src="https://avatars.githubusercontent.com/u/154442004?v=4"
                        alt="Author"
                        loading="lazy"
                        decoding="async"
                        className="w-10 h-10 rounded-full border border-white/20"
                      />
                      <div>
                        <div className="text-white font-semibold text-xs flex items-center gap-1.5">
                          <span>Adarsh B A</span>
                          <span className="text-[10px] text-zinc-400">&bull; 1st</span>
                        </div>
                        <div className="text-[10px] text-zinc-400">Full-Stack Software Engineer</div>
                        <div className="text-[9px] text-zinc-500">Just now &bull; 🌐</div>
                      </div>
                    </div>
                    <p className="text-zinc-300 text-xs mb-3">
                      Excited to share my latest technical writeup on architectural design and system performance:
                    </p>
                    <div className="border border-zinc-700 rounded-lg overflow-hidden bg-black/40">
                      <div className="h-32 bg-zinc-900 flex items-center justify-center text-zinc-600 text-xs font-mono p-4 text-center">
                        {title || "Article Banner Simulator"}
                      </div>
                      <div className="p-3 bg-zinc-900/90">
                        <div className="font-bold text-white text-xs truncate">{title || "Post Title"}</div>
                        <div className="text-[10px] text-zinc-400 font-mono mt-0.5">adhi.is-a.dev &bull; 4 min read</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Discord Embed */}
                {socialPlatform === "discord" && (
                  <div className="max-w-md mx-auto bg-[#313338] rounded-lg p-4 font-sans border border-white/5">
                    <div className="flex items-center gap-2 mb-2 text-xs">
                      <span className="font-bold text-white">NexusBot</span>
                      <span className="bg-[#5865f2] text-white text-[9px] px-1 py-0.2 rounded uppercase font-semibold">
                        BOT
                      </span>
                      <span className="text-zinc-400 text-[10px]">Today at {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="border-l-4 border-indigo-500 bg-[#2b2d31] rounded p-3 text-xs">
                      <div className="text-[11px] font-semibold text-zinc-400 font-mono mb-1">
                        blog.adhi.is-a.dev
                      </div>
                      <div className="font-bold text-white text-sm hover:underline cursor-pointer mb-1">
                        {title || "Article Title"}
                      </div>
                      <p className="text-zinc-300 text-xs leading-relaxed mb-2">
                        {excerpt || "Article summary snippet displayed on Discord channels."}
                      </p>
                      <div className="text-[10px] text-zinc-400 font-mono">
                        Author: Adarsh B A &bull; {new Date().toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Markdown Superpowers Toolbar (Group A) */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900 border border-white/10 rounded-t-xl px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                {/* Standard formatting */}
                <button
                  type="button"
                  onClick={() => insertSnippet("**", "**", "bold text")}
                  className="p-1.5 rounded hover:bg-white/10 text-zinc-300 hover:text-white"
                  title="Bold (**text**)"
                >
                  <Bold size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet("*", "*", "italic text")}
                  className="p-1.5 rounded hover:bg-white/10 text-zinc-300 hover:text-white"
                  title="Italic (*text*)"
                >
                  <Italic size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet("## ", "\n", "Heading 2")}
                  className="p-1.5 rounded hover:bg-white/10 text-zinc-300 hover:text-white"
                  title="Heading 2 (## text)"
                >
                  <Heading size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet("[", "](https://example.com)", "link title")}
                  className="p-1.5 rounded hover:bg-white/10 text-zinc-300 hover:text-white"
                  title="Link [title](url)"
                >
                  <LinkIcon size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet("> ", "\n", "Quote text")}
                  className="p-1.5 rounded hover:bg-white/10 text-zinc-300 hover:text-white"
                  title="Blockquote (> text)"
                >
                  <Quote size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet("- ", "\n", "List item")}
                  className="p-1.5 rounded hover:bg-white/10 text-zinc-300 hover:text-white"
                  title="Bullet List (- item)"
                >
                  <List size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet("- [ ] ", "\n", "Task description")}
                  className="p-1.5 rounded hover:bg-white/10 text-zinc-300 hover:text-white"
                  title="Task List (- [ ] item)"
                >
                  <CheckSquare size={13} />
                </button>

                {/* Inline Emoji Picker (LinkedIn-style) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker((prev) => !prev)}
                    className={`p-1.5 rounded transition-colors ${
                      showEmojiPicker
                        ? "bg-white/15 text-white"
                        : "hover:bg-white/10 text-zinc-300 hover:text-white"
                    }`}
                    title="Insert Emoji"
                    aria-label="Insert Emoji"
                  >
                    <Smile size={13} />
                  </button>
                  {showEmojiPicker && (
                    <div className="ui-menu-origin absolute left-0 top-full mt-2 z-50 w-64 bg-zinc-950 border border-white/15 rounded-xl p-2.5 shadow-2xl">
                      <div className="flex items-center justify-between mb-2 px-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                          Insert Emoji
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowEmojiPicker(false)}
                          className="text-zinc-500 hover:text-white"
                          aria-label="Close emoji picker"
                        >
                          <X size={12} />
                        </button>
                      </div>
                      <div className="grid grid-cols-8 gap-1">
                        {[
                          "🚀", "🔥", "✨", "💡", "⚡", "🎯", "📌", "📣",
                          "💻", "🛠️", "⚙️", "🧠", "📊", "📈", "🔒", "☁️",
                          "✅", "❌", "⚠️", "ℹ️", "👉", "⬇️", "➡️", "🔗",
                          "🎉", "👏", "🙌", "🤝", "❤️", "⭐", "🏆", "📝",
                        ].map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              insertSnippet(emoji, "", "");
                              setShowEmojiPicker(false);
                            }}
                            className="h-7 w-7 flex items-center justify-center rounded hover:bg-white/10 text-base transition-colors"
                            title={`Insert ${emoji}`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="h-4 w-px bg-white/10 mx-1" />

                {/* Code Block with Language Selector */}
                <div className="flex items-center gap-1 bg-black/40 px-2 py-1 rounded border border-white/5">
                  <Code size={13} className="text-indigo-400" />
                  <select
                    value={codeLang}
                    onChange={(e) => setCodeLang(e.target.value)}
                    className="bg-transparent text-white text-[11px] focus:outline-none cursor-pointer"
                  >
                    <option value="typescript" className="bg-zinc-900">TypeScript</option>
                    <option value="javascript" className="bg-zinc-900">JavaScript</option>
                    <option value="python" className="bg-zinc-900">Python</option>
                    <option value="sql" className="bg-zinc-900">SQL</option>
                    <option value="rust" className="bg-zinc-900">Rust</option>
                    <option value="bash" className="bg-zinc-900">Bash / Shell</option>
                    <option value="json" className="bg-zinc-900">JSON</option>
                    <option value="yaml" className="bg-zinc-900">YAML</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => insertCodeBlock(codeLang)}
                    className="ml-1 text-[10px] text-zinc-400 hover:text-white font-mono"
                    title="Insert Code Block"
                  >
                    +Insert
                  </button>
                </div>

                {/* GitHub Callout Dropdown */}
                <div className="flex items-center gap-1 bg-black/40 px-2 py-1 rounded border border-white/5">
                  <Info size={13} className="text-zinc-400" />
                  <select
                    onChange={(e) => {
                      if (e.target.value) {
                        insertCallout(e.target.value as any);
                        e.target.value = "";
                      }
                    }}
                    defaultValue=""
                    className="bg-transparent text-white text-[11px] focus:outline-none cursor-pointer"
                  >
                    <option value="" disabled className="bg-zinc-900">Callout</option>
                    <option value="NOTE" className="bg-zinc-900">[!NOTE]</option>
                    <option value="TIP" className="bg-zinc-900">[!TIP]</option>
                    <option value="IMPORTANT" className="bg-zinc-900">[!IMPORTANT]</option>
                    <option value="WARNING" className="bg-zinc-900">[!WARNING]</option>
                    <option value="CAUTION" className="bg-zinc-900">[!CAUTION]</option>
                  </select>
                </div>

                {/* Table Snippet */}
                <button
                  type="button"
                  onClick={insertTableSnippet}
                  className="px-2 py-1 bg-black/40 hover:bg-white/10 rounded border border-white/5 text-[11px] text-zinc-300 hover:text-white transition-colors"
                  title="Insert 3-column table"
                >
                  +Table
                </button>

                {/* KaTeX Math */}
                <button
                  type="button"
                  onClick={insertKaTeXSnippet}
                  className="px-2 py-1 bg-black/40 hover:bg-white/10 rounded border border-white/5 text-[11px] font-mono text-zinc-300 hover:text-white transition-colors"
                  title="Insert math block"
                >
                  $$Math$$
                </button>

                <div className="h-4 w-px bg-white/10 mx-1" />

                {/* In-Composer Image Upload */}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleComposerImageUpload}
                  accept="image/*"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingImage}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white transition-colors disabled:opacity-50"
                  title="Add photo from your device"
                >
                  {isUploadingImage ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
                  <span>{isUploadingImage ? "Adding..." : "Add Photo"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleInsertImageUrl}
                  className="flex items-center gap-1 px-2 py-1 rounded hover:bg-white/10 text-zinc-300 hover:text-white transition-colors text-[11px]"
                  title="Insert image from URL"
                >
                  <LinkIcon size={12} />
                  <span>Photo URL</span>
                </button>
              </div>

              {/* Word Count & Reading Time HUD */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-zinc-400 font-mono text-[11px]">
                  <span>{wordCount} words</span>
                  <span>&bull;</span>
                  <span className="text-indigo-400">{readingTime}</span>
                </div>

                {/* View Switcher */}
                <div className="flex items-center gap-1 bg-black/40 p-1 rounded-lg border border-white/5">
                  <button
                    type="button"
                    onClick={() => setEditorMode("write")}
                    className={`p-1.5 rounded ${editorMode === "write" ? "bg-white/20 text-white" : "text-zinc-500 hover:text-zinc-300"}`}
                    title="Write Mode"
                  >
                    <PenLine size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode("split")}
                    className={`p-1.5 rounded hidden md:block ${editorMode === "split" ? "bg-white/20 text-white" : "text-zinc-500 hover:text-zinc-300"}`}
                    title="Split Screen"
                  >
                    <Columns2 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode("preview")}
                    className={`p-1.5 rounded ${editorMode === "preview" ? "bg-white/20 text-white" : "text-zinc-500 hover:text-zinc-300"}`}
                    title="Preview Mode"
                  >
                    <Eye size={13} />
                  </button>
                </div>
              </div>
            </div>

            {/* Editor Textarea & Live Markdown Preview Workspace */}
            <div className="flex-1 flex flex-col md:flex-row border-x border-b border-white/10 rounded-b-xl overflow-hidden min-h-[460px]">
              {(editorMode === "write" || editorMode === "split") && (
                <div className={`flex-1 flex flex-col ${editorMode === "split" ? "border-r border-white/10" : ""}`}>
                  <textarea
                    ref={textareaRef}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={"## Introduction\n\nWrite your technical article here using standard markdown..."}
                    className="w-full flex-1 bg-zinc-950 p-4 text-zinc-200 font-mono text-sm focus:outline-none resize-none leading-relaxed"
                  />
                </div>
              )}

              {(editorMode === "preview" || editorMode === "split") && (
                <div className="flex-1 bg-zinc-900/30 p-6 overflow-y-auto prose prose-invert prose-sm max-w-none">
                  {content ? (
                    <MarkdownRenderer content={content} />
                  ) : (
                    <p className="text-zinc-600 italic">Live markdown preview will render here...</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB: MANAGE POSTS (WITH DRAFT/PUBLISH FILTER & GROUP B STATUS BADGES)      */}
        {/* ========================================================================= */}
        {activeTab === "manage" && (
          <div className="flex-1 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Published Entries</h1>
                <p className="text-xs text-zinc-500 mt-1">
                  Review, edit, purge, or toggle draft/published status for articles in the database.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3">
                {/* Filter Tabs */}
                <div className="flex items-center bg-zinc-900 border border-white/10 p-1 rounded-lg text-xs font-medium w-full sm:w-auto">
                  {(["all", "published", "drafts"] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setPostFilter(filter)}
                      className={`px-3 py-1.5 rounded-md capitalize transition-colors ${
                        postFilter === filter
                          ? "bg-white/15 text-white font-semibold"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>

                {/* Search Bar */}
                <div className="relative w-full sm:w-64">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Search articles..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="ui-search-expand w-full bg-zinc-900 border border-white/10 rounded-lg pl-9 pr-3.5 py-2 text-sm text-white focus:outline-none focus:border-white/30"
                  />
                </div>
              </div>
            </div>

            <div className="bg-zinc-900/40 border border-white/5 rounded-xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[520px]">
                <thead className="bg-zinc-900 border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500 font-semibold font-mono">
                  <tr>
                    <th className="px-5 py-3.5">Title</th>
                    <th className="px-5 py-3.5 hidden md:table-cell">Slug</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 hidden lg:table-cell">Views / Avg Time</th>
                    <th className="px-5 py-3.5 hidden sm:table-cell">Date</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredPosts.map((post) => (
                    <tr key={post.slug} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="px-5 py-4 font-medium text-white">
                        <div className="flex items-center gap-2">
                          <span>{post.title}</span>
                          {post.published !== false && (
                            <a
                              href={`/${post.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-zinc-500 hover:text-indigo-400"
                              title="Open live post"
                            >
                              <ExternalLink size={13} />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-zinc-500 font-mono text-xs hidden md:table-cell">
                        {post.slug}
                      </td>
                      <td className="px-5 py-4">
                        {(() => {
                          const isScheduled =
                            post.published !== false &&
                            Boolean(post.created_at) &&
                            new Date(post.created_at).getTime() > Date.now();
                          const badgeClass =
                            post.published === false
                              ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                              : isScheduled
                                ? "bg-sky-500/10 text-sky-400 border-sky-500/20"
                                : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
                          const dotClass =
                            post.published === false
                              ? "bg-amber-400"
                              : isScheduled
                                ? "bg-sky-400"
                                : "bg-emerald-400";
                          const label =
                            post.published === false
                              ? "Draft"
                              : isScheduled
                                ? "Scheduled"
                                : "Published";
                          return (
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${badgeClass}`}
                              title={isScheduled ? `Goes live: ${new Date(post.created_at).toLocaleString()}` : undefined}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                              <span>{label}</span>
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-5 py-4 text-zinc-400 font-mono text-xs hidden lg:table-cell tabular-nums">
                        {(() => {
                          const stat = postStatsMap[post.slug];
                          if (!stat || stat.views === 0) return <span className="text-zinc-600">0 views</span>;
                          return (
                            <span title={`Total time: ${formatDuration(stat.totalSec)}`}>
                              {stat.views} {stat.views === 1 ? "view" : "views"} &middot; {formatDuration(stat.avgSec)}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-5 py-4 text-zinc-500 text-xs hidden sm:table-cell">
                        {new Date(post.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex justify-end items-center gap-2.5 text-xs font-semibold">
                          {post.published === false ? (
                            <button
                              type="button"
                              onClick={() => togglePublishPost(post.slug, false)}
                              className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 rounded text-[11px] font-semibold transition-colors"
                              title="Publish post immediately to live journal"
                            >
                              Publish Now
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => togglePublishPost(post.slug, true)}
                              className="px-2 py-1 text-zinc-500 hover:text-amber-400 text-[11px] transition-colors"
                              title="Move post to drafts"
                            >
                              Unpublish
                            </button>
                          )}
                          <button
                            onClick={() => handleDuplicatePost(post)}
                            className="text-zinc-500 hover:text-indigo-300 transition-colors"
                            title="Clone as a new draft"
                          >
                            Clone
                          </button>
                          <button
                            onClick={() => loadPostForEdit(post)}
                            className="text-zinc-400 hover:text-white transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(post.slug)}
                            className="text-red-400 hover:text-red-300 transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredPosts.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-zinc-500">
                        {searchQuery ? "No posts match your search query." : "No posts found."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: COMMENTS & MAINTENANCE NOTICES */}
        {activeTab === "comments" && (
          <div className="flex-1 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Comments &amp; Notices</h1>
                <p className="text-xs text-zinc-500 mt-1">
                  Review and delete rows in <code className="text-zinc-400 font-mono">blog_comments</code> (including saved maintenance notices).
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="flex items-center bg-zinc-900 border border-white/10 p-1 rounded-lg text-xs font-medium">
                  {(["all", "comments", "notices"] as const).map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setCommentFilter(filter)}
                      className={`px-3 py-1.5 rounded-md capitalize transition-colors ${
                        commentFilter === filter
                          ? "bg-white/15 text-white font-semibold"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleClearOldNotices}
                  disabled={!commentsList.some((c) => c.post_slug === "__nexus_maintenance_notice__")}
                  className="px-3 py-1.5 bg-zinc-900 hover:bg-red-500/10 text-zinc-400 hover:text-red-400 border border-white/10 rounded-lg text-xs font-medium transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  title="Delete all saved maintenance notice rows"
                >
                  Clear Old Notices
                </button>

                <button
                  type="button"
                  onClick={fetchComments}
                  disabled={isLoadingComments}
                  className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 rounded-lg transition-colors"
                  title="Refresh comments"
                >
                  <RefreshCw size={14} className={isLoadingComments ? "animate-spin text-indigo-400" : ""} />
                </button>
              </div>
            </div>

            <div className="bg-zinc-900/40 border border-white/5 rounded-xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-900 border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500 font-semibold font-mono">
                  <tr>
                    <th className="px-5 py-3.5">Type</th>
                    <th className="px-5 py-3.5">Slug / Author</th>
                    <th className="px-5 py-3.5">Content</th>
                    <th className="px-5 py-3.5 hidden sm:table-cell">Date</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {commentsList
                    .filter((c) => {
                      const isNotice = c.post_slug === "__nexus_maintenance_notice__";
                      if (commentFilter === "notices") return isNotice;
                      if (commentFilter === "comments") return !isNotice;
                      return true;
                    })
                    .map((item) => {
                      const isNotice = item.post_slug === "__nexus_maintenance_notice__";
                      return (
                        <tr key={item.id} className="hover:bg-zinc-800/30 transition-colors">
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                                isNotice
                                  ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                  : "bg-indigo-500/10 text-indigo-300 border-indigo-500/20"
                              }`}
                            >
                              {isNotice ? "Notice" : "Comment"}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <div className="font-mono text-xs text-zinc-300">{item.post_slug}</div>
                            <div className="text-[11px] text-zinc-500 mt-0.5">{item.user_name || "Guest"}</div>
                          </td>
                          <td className="px-5 py-4 text-zinc-200 text-xs max-w-md break-words">
                            {item.content ? item.content : <span className="text-zinc-500 italic">(empty — cleared notice)</span>}
                          </td>
                          <td className="px-5 py-4 text-zinc-500 text-xs hidden sm:table-cell whitespace-nowrap">
                            {new Date(item.created_at).toLocaleDateString()}
                          </td>
                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-3">
                              {!isNotice && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyingTo(item);
                                    setReplyText("");
                                  }}
                                  className="text-xs font-semibold text-zinc-400 hover:text-white transition-colors"
                                >
                                  Reply
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteComment(item.id)}
                                className="text-xs font-semibold text-red-400 hover:text-red-300 transition-colors"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  {commentsList.filter((c) => {
                    if (c.post_slug === "__nexus_post_analytics__") return false;
                    const isNotice = c.post_slug === "__nexus_maintenance_notice__";
                    if (commentFilter === "notices") return isNotice;
                    if (commentFilter === "comments") return !isNotice;
                    return true;
                  }).length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-zinc-500">
                        {isLoadingComments ? "Loading comments..." : "No entries found."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {replyingTo && (
              <div className="mt-4 bg-zinc-900/60 border border-white/10 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>
                    Replying as <strong className="text-white">Adarsh B A (Author)</strong> on{" "}
                    <code className="font-mono text-zinc-300">{replyingTo.post_slug}</code>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="hover:text-white"
                  >
                    <X size={14} />
                  </button>
                </div>
                <textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={2}
                  placeholder="Write your reply..."
                  className="w-full bg-zinc-950 border border-white/10 rounded-lg p-3 text-xs text-white focus:outline-none focus:border-white/30 resize-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleReplySubmit}
                    disabled={!replyText.trim()}
                    className="px-4 py-1.5 bg-white hover:bg-zinc-200 text-black font-semibold rounded-lg text-xs disabled:opacity-40"
                  >
                    Post Reply
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB: MEDIA LIBRARY (GROUP A SUPERPOWER)                                   */}
        {/* ========================================================================= */}
        {activeTab === "media" && (
          <div className="flex-1 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Media Library</h1>
                <p className="text-xs text-zinc-500 mt-1">
                  Manage static assets and imagery hosted in the Supabase Storage <code className="text-zinc-400 font-mono">assets</code> bucket.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="file"
                  ref={mediaAssetInputRef}
                  onChange={handleMediaUpload}
                  accept="image/*"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => mediaAssetInputRef.current?.click()}
                  disabled={isUploadingAsset}
                  className="px-4 py-2 bg-white hover:bg-zinc-200 text-black font-semibold rounded-lg text-xs transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {isUploadingAsset ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  <span>{isUploadingAsset ? "Uploading..." : "Upload Asset"}</span>
                </button>

                <button
                  type="button"
                  onClick={fetchMediaAssets}
                  disabled={isLoadingMedia}
                  className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 rounded-lg transition-colors"
                  title="Refresh Media Assets"
                >
                  <RefreshCw size={14} className={isLoadingMedia ? "animate-spin text-indigo-400" : ""} />
                </button>
              </div>
            </div>

            {/* Asset Search */}
            <div className="mb-6 max-w-md">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Filter assets by name..."
                  value={mediaSearch}
                  onChange={(e) => setMediaSearch(e.target.value)}
                  className="w-full bg-zinc-900 border border-white/10 rounded-lg pl-9 pr-3.5 py-2 text-sm text-white focus:outline-none focus:border-white/30"
                />
              </div>
            </div>

            {/* Assets Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {mediaAssets
                .filter((a) => (a.name || "").toLowerCase().includes(mediaSearch.toLowerCase()))
                .map((asset) => (
                  <div
                    key={asset.path}
                    className="bg-zinc-900/60 border border-white/5 rounded-xl overflow-hidden flex flex-col justify-between group hover:border-white/20 transition-all shadow-md"
                  >
                    <div className="aspect-video bg-black/50 relative overflow-hidden flex items-center justify-center border-b border-white/5">
                      <img
                        src={asset.url}
                        alt={asset.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    </div>

                    <div className="p-3.5 space-y-2">
                      <div className="font-mono text-xs text-white truncate" title={asset.name}>
                        {asset.name}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-zinc-500 font-mono">
                        <span>{asset.size ? `${Math.round(asset.size / 1024)} KB` : "Asset"}</span>
                        <span>{asset.updated_at ? new Date(asset.updated_at).toLocaleDateString() : ""}</span>
                      </div>

                      <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-1 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            const markdown = `![${asset.name.replace(/\.[^/.]+$/, "")}](${asset.url})`;
                            navigator.clipboard.writeText(markdown);
                            setMessage(`Copied markdown tag for "${asset.name}"!`);
                            setTimeout(() => setMessage(""), 3000);
                          }}
                          className="px-2 py-1 bg-white/5 hover:bg-white/15 text-zinc-300 hover:text-white rounded text-[11px] font-mono flex items-center gap-1 transition-colors"
                          title="Copy Markdown image tag"
                        >
                          <Copy size={11} />
                          <span>Copy MD</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            insertSnippet(`\n![${asset.name.replace(/\.[^/.]+$/, "")}](${asset.url})\n`, "", "");
                            setActiveTab("write");
                            setMessage(`Inserted "${asset.name}" into composer.`);
                            setTimeout(() => setMessage(""), 3000);
                          }}
                          className="px-2 py-1 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 rounded text-[11px] font-semibold transition-colors"
                          title="Insert image directly into article composer"
                        >
                          +Insert
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteAsset(asset.path, asset.name)}
                          className="p-1 text-zinc-500 hover:text-red-400 transition-colors"
                          title="Delete asset from Supabase"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

              {mediaAssets.length === 0 && !isLoadingMedia && (
                <div className="col-span-full py-16 text-center text-zinc-500 border border-dashed border-white/10 rounded-2xl px-6">
                  <ImageIcon size={32} className="mx-auto mb-3 opacity-40" />
                  {bucketMissing ? (
                    <>
                      <p className="text-sm font-semibold text-amber-400">
                        Supabase Storage bucket &quot;assets&quot; is not created yet
                      </p>
                      <p className="text-xs text-zinc-400 mt-1.5 max-w-md mx-auto mb-5">
                        You can still upload photos right here (they will be compressed and ready to insert into any post), or create a public <code className="text-white font-mono">assets</code> bucket in Supabase Dashboard &rarr; Storage.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-medium">No assets found in media library.</p>
                      <p className="text-xs text-zinc-600 mt-1 mb-5">Upload an image to use it across your posts.</p>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => mediaAssetInputRef.current?.click()}
                    disabled={isUploadingAsset}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-zinc-200 text-black font-semibold rounded-lg text-xs transition-colors disabled:opacity-50"
                  >
                    {isUploadingAsset ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    <span>{isUploadingAsset ? "Uploading..." : "Upload Photo"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB: SYSTEM CONTROL & DEVOPS COMMAND CENTER (GROUP C SUPERPOWERS)         */}
        {/* ========================================================================= */}
        {activeTab === "system" && (
          <div className="flex-1 max-w-4xl space-y-8">
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight mb-2">System Control</h1>
              <p className="text-xs text-zinc-500">
                Manage maintenance overlays, site notices, GitHub deployments, and database status.
              </p>
            </div>

            {/* Maintenance Toggles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Portfolio Switch */}
              <div className="bg-zinc-900/60 border border-white/5 p-6 rounded-2xl flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-white font-semibold flex items-center gap-2">
                      <Globe size={16} className="text-zinc-400" />
                      Portfolio Maintenance
                    </h3>
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        maintenanceMode ? "bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.6)]" : "bg-emerald-400"
                      }`}
                    />
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed mb-6">
                    Toggles the maintenance overlay on <code className="text-zinc-300 font-mono">adhi.is-a.dev</code>.
                  </p>
                </div>
                <button
                  onClick={() => toggleSwitch("portfolio")}
                  className={`w-full py-3 rounded-xl font-semibold text-xs tracking-wider uppercase transition-all ${
                    maintenanceMode
                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500 hover:text-black"
                      : "bg-white/10 text-white border border-white/10 hover:bg-white/20"
                  }`}
                >
                  {maintenanceMode ? "LOCKED (Click to Unlock)" : "PUBLIC (Click to Lock)"}
                </button>
              </div>

              {/* Journal Switch */}
              <div className="bg-zinc-900/60 border border-white/5 p-6 rounded-2xl flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-white font-semibold flex items-center gap-2">
                      <Terminal size={16} className="text-zinc-400" />
                      Journal Maintenance
                    </h3>
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        blogMaintenanceMode ? "bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.6)]" : "bg-emerald-400"
                      }`}
                    />
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed mb-6">
                    Toggles the maintenance overlay on <code className="text-zinc-300 font-mono">blog.adhi.is-a.dev</code>.
                  </p>
                </div>
                <button
                  onClick={() => toggleSwitch("blog")}
                  className={`w-full py-3 rounded-xl font-semibold text-xs tracking-wider uppercase transition-all ${
                    blogMaintenanceMode
                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500 hover:text-black"
                      : "bg-white/10 text-white border border-white/10 hover:bg-white/20"
                  }`}
                >
                  {blogMaintenanceMode ? "LOCKED (Click to Unlock)" : "PUBLIC (Click to Lock)"}
                </button>
              </div>
            </div>

            {/* Maintenance Notice */}
            <div className="bg-zinc-900/60 border border-white/5 p-6 rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Info size={18} className="text-zinc-400" />
                  <div>
                    <h3 className="text-white font-semibold text-sm">Maintenance Notice</h3>
                    <p className="text-xs text-zinc-500">
                      Custom message shown on the maintenance screen across both sites.
                    </p>
                  </div>
                </div>

                <button
                  onClick={saveBroadcastNotice}
                  disabled={isSavingNotice}
                  className="px-4 py-2 bg-white hover:bg-zinc-200 text-black font-semibold rounded-lg text-xs transition-colors flex items-center gap-1.5"
                >
                  {isSavingNotice ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  <span>Save Notice</span>
                </button>
              </div>

              <textarea
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                placeholder="Optional custom maintenance message (leave blank for default)..."
                rows={2}
                className="w-full bg-zinc-950 border border-white/10 rounded-lg p-3 text-white text-xs font-mono focus:outline-none focus:border-white/30 resize-none"
              />

              {broadcastMessage && (
                <div className="p-3 bg-white/5 border border-white/10 rounded-lg text-xs text-zinc-300 flex items-start gap-2">
                  <Info size={14} className="mt-0.5 flex-shrink-0 text-zinc-400" />
                  <div>
                    <div className="font-semibold text-white">Preview:</div>
                    <div className="mt-0.5 font-mono">{broadcastMessage}</div>
                  </div>
                </div>
              )}
            </div>

            {/* GitHub Deployments */}
            <div className="bg-zinc-900/60 border border-white/5 p-6 rounded-2xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Server size={18} className="text-zinc-400" />
                  <div>
                    <h3 className="text-white font-semibold text-sm">GitHub Deployments</h3>
                    <p className="text-xs text-zinc-500">
                      Recent GitHub Actions builds and manual rebuild trigger.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={fetchGithubRuns}
                    disabled={isLoadingRuns}
                    className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-white/10 font-mono rounded-lg text-xs transition-colors flex items-center gap-1.5"
                    title="Refresh GitHub Actions status"
                  >
                    <RefreshCw size={12} className={isLoadingRuns ? "animate-spin text-indigo-400" : ""} />
                    <span>Refresh</span>
                  </button>
                  <a
                    href="https://github.com/developeradhi/blog/actions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/30 font-semibold rounded-lg text-xs transition-colors flex items-center gap-1.5"
                  >
                    <ExternalLink size={13} />
                    <span>Actions Console</span>
                  </a>
                </div>
              </div>

              {/* 1-Click Rebuild Trigger */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-black/40 border border-white/5 p-3.5 rounded-xl">
                <input
                  type="password"
                  value={ghToken}
                  onChange={(e) => setGhToken(e.target.value)}
                  placeholder="Optional GitHub PAT (saved locally in browser) for 1-click rebuild..."
                  className="flex-1 bg-zinc-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={triggerGithubDeploy}
                  disabled={isTriggeringDeploy}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-bold rounded-lg text-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  {isTriggeringDeploy ? <Loader2 size={13} className="animate-spin" /> : <Server size={13} />}
                  <span>{isTriggeringDeploy ? "Dispatching..." : "Trigger Rebuild"}</span>
                </button>
              </div>

              {/* Live Workflow Runs */}
              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Recent Blog Deployments
                </div>
                {ghRuns.length > 0 ? (
                  <div className="divide-y divide-white/5 bg-black/40 border border-white/5 rounded-xl overflow-hidden">
                    {ghRuns.map((run) => {
                      const isSuccess = run.conclusion === "success";
                      const isRunning = run.status === "in_progress" || run.status === "queued";
                      return (
                        <a
                          key={run.id}
                          href={run.html_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between px-4 py-2.5 hover:bg-white/5 transition-colors text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                isRunning
                                  ? "bg-amber-400 animate-pulse"
                                  : isSuccess
                                  ? "bg-emerald-400"
                                  : "bg-red-400"
                              }`}
                            />
                            <span className="text-zinc-200 font-medium truncate">
                              {run.display_title || run.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-500 flex-shrink-0 ml-3">
                            <span className={isSuccess ? "text-emerald-400" : isRunning ? "text-amber-400" : "text-red-400"}>
                              {isRunning ? run.status : run.conclusion || run.status}
                            </span>
                            <span>{new Date(run.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-xs text-zinc-500 font-mono bg-black/40 border border-white/5 p-3 rounded-xl">
                    {isLoadingRuns ? "Fetching live workflow runs..." : "Click Refresh to load recent GitHub Actions runs."}
                  </div>
                )}
              </div>
            </div>

            {/* Supabase Database & Storage Inspector (Group C) */}
            <div className="bg-zinc-900/60 border border-white/5 p-6 rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Database size={18} className="text-emerald-400" />
                  <div>
                    <h3 className="text-white font-semibold text-sm">Database Status</h3>
                    <p className="text-xs text-zinc-500">
                      Supabase connection latency, post count, and storage status.
                    </p>
                  </div>
                </div>

                <button
                  onClick={pingDatabase}
                  disabled={isPingingDb}
                  className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-white/10 rounded-lg text-xs font-mono flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw size={12} className={isPingingDb ? "animate-spin text-indigo-400" : ""} />
                  <span>Ping Latency</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div className="bg-black/40 border border-white/5 p-3 rounded-xl">
                  <div className="text-zinc-500 text-[10px] uppercase">Database Roundtrip</div>
                  <div className="text-lg font-bold text-emerald-400 mt-1">
                    {dbLatency !== null ? `${dbLatency}ms` : "Active"}
                  </div>
                </div>

                <div className="bg-black/40 border border-white/5 p-3 rounded-xl">
                  <div className="text-zinc-500 text-[10px] uppercase">Total Blog Posts</div>
                  <div className="text-lg font-bold text-white mt-1">{existingPosts.length}</div>
                </div>

                <div className="bg-black/40 border border-white/5 p-3 rounded-xl">
                  <div className="text-zinc-500 text-[10px] uppercase">Storage Bucket</div>
                  <div className="text-lg font-bold text-indigo-300 mt-1">{storageCount} assets</div>
                </div>

                <div className="bg-black/40 border border-white/5 p-3 rounded-xl">
                  <div className="text-zinc-500 text-[10px] uppercase">RLS Security Status</div>
                  <div className="text-lg font-bold text-emerald-400 mt-1">Enforced</div>
                </div>
              </div>
            </div>

            {/* Group 3 & 4: Analytics Shortcuts & Full JSON Backup */}
            <div className="bg-zinc-900/60 border border-white/5 p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-white font-semibold text-sm">Analytics &amp; Backups</h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Open live GA4 / Search Console dashboards or export all database tables to JSON.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="https://analytics.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>GA4 Analytics</span>
                  <ExternalLink size={12} />
                </a>
                <a
                  href="https://search.google.com/search-console"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Search Console</span>
                  <ExternalLink size={12} />
                </a>
                <button
                  type="button"
                  onClick={handleExportBackup}
                  disabled={isExportingBackup}
                  className="px-3.5 py-2 bg-white hover:bg-zinc-200 text-black font-semibold rounded-lg text-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {isExportingBackup ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                  <span>{isExportingBackup ? "Exporting..." : "Export Backup (JSON)"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB: SECURITY & 2FA MANAGEMENT                                            */}
        {/* ========================================================================= */}
        {activeTab === "security" && (
          <div className="flex-1 max-w-3xl">
            <h1 className="text-2xl font-bold text-white tracking-tight mb-2">Security & 2FA</h1>
            <p className="text-xs text-zinc-500 mb-8">
              Enforce cryptographic two-factor authentication on administrative sessions.
            </p>

            <div className="bg-zinc-900/60 border border-white/5 p-6 sm:p-8 rounded-2xl mb-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/5">
                <div>
                  <h2 className="text-sm font-bold text-white uppercase tracking-wider">Active Session</h2>
                  <p className="text-xs text-zinc-400 mt-1 font-mono">{user?.email || "Authenticated Admin"}</p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOutAllDevices}
                  className="px-4 py-2 bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border border-white/10 rounded-lg text-xs font-semibold transition-colors"
                >
                  Sign Out All Devices
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 text-xs">
                <div>
                  <div className="text-zinc-500 font-mono uppercase text-[10px]">Assurance Level</div>
                  <div className={`font-semibold mt-1 ${totpEnrolled ? "text-emerald-400" : "text-amber-400"}`}>
                    {totpEnrolled ? "AAL2 (MFA Enforced)" : "AAL1 (Password Only)"}
                  </div>
                </div>
                <div>
                  <div className="text-zinc-500 font-mono uppercase text-[10px]">Idle Auto-Lock</div>
                  <div className="font-mono text-white mt-1 tabular-nums">{formattedIdleTimer} remaining</div>
                </div>
                <div>
                  <div className="text-zinc-500 font-mono uppercase text-[10px]">Last Sign-In</div>
                  <div className="font-mono text-zinc-300 mt-1">
                    {user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString() : "Current session"}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-zinc-900/60 border border-white/5 p-6 sm:p-8 rounded-2xl mb-6">
              <div className="flex items-center gap-4 mb-6">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                    totpEnrolled
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                  }`}
                >
                  <ShieldCheck size={24} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Time-based One-Time Password (TOTP)</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Status:{" "}
                    {totpEnrolled ? (
                      <span className="text-emerald-400 font-semibold">Active & Enforced (AAL2)</span>
                    ) : (
                      <span className="text-amber-400 font-semibold">Setup Recommended</span>
                    )}
                  </p>
                </div>
              </div>

              {!totpEnrolled ? (
                <div className="border-t border-white/5 pt-6 space-y-6">
                  {!totpQR ? (
                    <div>
                      <p className="text-sm text-zinc-400 leading-relaxed mb-6">
                        Protect your administrative console against password spraying and credential leaks by pairing an authenticator app (Google Authenticator, Authy, or 1Password).
                      </p>
                      <button
                        onClick={startTotpEnrollment}
                        disabled={totpLoading}
                        className="px-5 py-2.5 bg-white hover:bg-zinc-200 text-black font-semibold rounded-lg text-sm transition-colors disabled:opacity-50 flex items-center gap-2"
                      >
                        {totpLoading ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                        <span>Begin 2FA Enrollment</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col md:flex-row gap-8 items-start">
                      <div
                        className="bg-white p-3 rounded-xl flex items-center justify-center [&>svg]:w-44 [&>svg]:h-44"
                        dangerouslySetInnerHTML={{ __html: totpQR }}
                      />
                      <div className="flex-1 space-y-4">
                        <p className="text-sm text-zinc-400">
                          Scan the QR code with your authenticator, or manually enter the key below:
                        </p>

                        {totpSecret && (
                          <div className="flex items-center gap-2 bg-black/50 border border-white/10 rounded-lg p-2.5 font-mono text-xs text-zinc-300">
                            <span className="truncate flex-1 select-all">{totpSecret}</span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(totpSecret);
                                setCopiedSecret(true);
                                setTimeout(() => setCopiedSecret(false), 2000);
                              }}
                              className="text-zinc-400 hover:text-white"
                              title="Copy Secret"
                            >
                              {copiedSecret ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                            </button>
                          </div>
                        )}

                        <div className="flex gap-2.5 pt-2">
                          <input
                            type="text"
                            maxLength={6}
                            placeholder="000000"
                            value={totpVerifyCode}
                            onChange={(e) => setTotpVerifyCode(e.target.value.replace(/\D/g, ""))}
                            className="w-36 bg-zinc-950 border border-white/10 rounded-lg px-4 py-2.5 text-center text-white font-mono tracking-widest text-lg focus:outline-none focus:border-emerald-500"
                          />
                          <button
                            onClick={verifyTotpEnrollment}
                            disabled={totpLoading || totpVerifyCode.length !== 6}
                            className="px-5 py-2.5 bg-emerald-500 text-black font-bold rounded-lg hover:bg-emerald-400 transition-colors disabled:opacity-50 text-sm"
                          >
                            {totpLoading ? "Verifying..." : "Verify & Activate"}
                          </button>
                        </div>
                        {totpMessage && (
                          <p className={`text-xs ${totpMessage.includes("error") ? "text-red-400" : "text-emerald-400"}`}>
                            {totpMessage}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="border-t border-white/5 pt-6 space-y-4">
                  <p className="text-sm text-zinc-400">
                    Your console is secured with cryptographic TOTP verification. A 6-digit one-time code is required upon every sign-in.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={unenrollTotp}
                      disabled={totpLoading}
                      className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold transition-colors"
                    >
                      Reset / Re-enroll Authenticator
                    </button>
                    <button
                      onClick={handleSignOutAllDevices}
                      className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 rounded-lg text-xs font-semibold transition-colors"
                    >
                      Sign Out All Devices
                    </button>
                  </div>
                  {totpMessage && (
                    <p className="text-xs text-emerald-400 font-medium">{totpMessage}</p>
                  )}
                </div>
              )}
            </div>

            <div className="bg-zinc-900/60 border border-white/5 p-6 sm:p-8 rounded-2xl">
              <h2 className="text-base font-bold text-white mb-1">Update Administrator Password</h2>
              <p className="text-xs text-zinc-500 mb-5">Minimum 10 characters. Applied immediately across your account.</p>
              <form onSubmit={handlePasswordChange} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 10 chars)"
                  autoComplete="new-password"
                  className="bg-zinc-950 border border-white/10 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                  className="bg-zinc-950 border border-white/10 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40"
                />
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs">
                    {pwFeedback ? (
                      <span className={pwFeedback.isError ? "text-red-400" : "text-emerald-400"}>
                        {pwFeedback.text}
                      </span>
                    ) : (
                      <span className="text-zinc-500 font-mono">
                        Strength: {newPassword.length >= 14 ? "Strong" : newPassword.length >= 10 ? "Good" : "Weak"}
                      </span>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={pwUpdating || !newPassword || !confirmPassword}
                    className="px-5 py-2 bg-white hover:bg-zinc-200 text-black font-semibold rounded-lg text-xs transition-colors disabled:opacity-40"
                  >
                    {pwUpdating ? "Updating..." : "Update Password"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
