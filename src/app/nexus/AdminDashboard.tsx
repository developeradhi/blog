"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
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
} from "lucide-react";

export default function AdminDashboard({ user, onLogout }: { user: any; onLogout?: () => void }) {
  const [activeTab, setActiveTab] = useState("write");
  const [existingPosts, setExistingPosts] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Editor State
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [editorMode, setEditorMode] = useState<"write" | "preview" | "split">("split");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  // System & Telemetry State
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [blogMaintenanceMode, setBlogMaintenanceMode] = useState(false);
  const [dbLatency, setDbLatency] = useState<number | null>(null);
  const [isPingingDb, setIsPingingDb] = useState(false);

  // 2FA State
  const [totpQR, setTotpQR] = useState("");
  const [totpSecret, setTotpSecret] = useState("");
  const [totpFactorId, setTotpFactorId] = useState("");
  const [totpVerifyCode, setTotpVerifyCode] = useState("");
  const [totpEnrolled, setTotpEnrolled] = useState(false);
  const [totpMessage, setTotpMessage] = useState("");
  const [totpLoading, setTotpLoading] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetchPosts();
    fetchSettings();
    checkTotpEnrolled();
    pingDatabase();
  }, []);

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

  // Advanced Slug Auto-generator
  const generateSlugFromTitle = () => {
    if (!title) return;
    const generated = title
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setSlug(generated);
  };

  // Image Upload directly to Supabase Storage
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    setMessage("");

    try {
      const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `posts/${Date.now()}_${cleanName}`;

      const { data, error } = await supabase.storage.from("assets").upload(path, file, {
        cacheControl: "3600",
        upsert: false,
      });

      if (error) {
        setIsError(true);
        setMessage("Image upload failed: " + error.message);
      } else {
        const { data: publicData } = supabase.storage.from("assets").getPublicUrl(data.path);
        const imageUrl = publicData.publicUrl;
        
        // Insert markdown image tag at cursor position
        const imageMarkdown = `\n![${file.name.replace(/\.[^/.]+$/, "")}](${imageUrl})\n`;
        setContent((prev) => prev + imageMarkdown);
        setIsError(false);
        setMessage("Image uploaded and inserted into article!");
        setTimeout(() => setMessage(""), 4000);
      }
    } catch (err: any) {
      setIsError(true);
      setMessage("Upload error: " + (err.message || err));
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Safe Post Handler: Fixes duplicate key error via upsert
  const handleSave = async () => {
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

      const payload = {
        slug: cleanSlug,
        title: cleanTitle,
        excerpt: excerpt.trim() || cleanTitle,
        content: cleanContent,
        created_at: existing?.created_at || nowIso,
        updated_at: nowIso,
      };

      const { error } = await supabase
        .from("blog_posts")
        .upsert(payload, { onConflict: "slug" });

      if (error) {
        setIsError(true);
        setMessage("Database error: " + error.message);
      } else {
        setIsError(false);
        setMessage("Article successfully published to live journal!");
        fetchPosts();
        setTimeout(() => setMessage(""), 3500);
      }
    } catch (err: any) {
      setIsError(true);
      setMessage("Failed to save post: " + (err.message || err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (deleteSlug: string) => {
    if (!confirm(`Delete post "${deleteSlug}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("blog_posts").delete().eq("slug", deleteSlug);
    if (!error) {
      fetchPosts();
      if (slug === deleteSlug) {
        setSlug("");
        setTitle("");
        setExcerpt("");
        setContent("");
      }
    } else {
      alert("Failed to delete post: " + error.message);
    }
  };

  const toggleSwitch = async (type: "portfolio" | "blog") => {
    const isPort = type === "portfolio";
    const current = isPort ? maintenanceMode : blogMaintenanceMode;
    const updatePayload = isPort
      ? { is_maintenance_mode: !current }
      : { blog_maintenance_mode: !current };

    const { error } = await supabase.from("site_settings").update(updatePayload).eq("id", 1);
    if (!error) {
      if (isPort) setMaintenanceMode(!current);
      else setBlogMaintenanceMode(!current);
    } else {
      alert("Error updating site setting: " + error.message);
    }
  };

  // 2FA Management
  const startTotpEnrollment = async () => {
    setTotpLoading(true);
    setTotpMessage("");

    try {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      if (factors?.totp) {
        for (const factor of factors.totp) {
          if ((factor as any).status !== "verified") {
            try { await supabase.auth.mfa.unenroll({ factorId: factor.id }); } catch {}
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
      const { data, error } = await supabase.auth.mfa.challengeAndVerify({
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
          try { await supabase.auth.mfa.unenroll({ factorId: f.id }); } catch {}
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
    return (p.title || "").toLowerCase().includes(q) || (p.slug || "").toLowerCase().includes(q);
  });

  return (
    <div className="flex flex-col lg:flex-row min-h-[85vh] bg-zinc-950 text-zinc-300 border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
      {/* SIDEBAR */}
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
              { id: "manage", label: "Manage Posts", icon: Files },
              { id: "system", label: "System Control", icon: Sliders },
              { id: "security", label: "Security & 2FA", icon: ShieldCheck },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                    isActive
                      ? "bg-white/10 text-white font-semibold shadow-inner"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                  }`}
                >
                  <Icon size={16} className={isActive ? "text-white" : "text-zinc-500"} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Live Telemetry Card in Sidebar */}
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
              <span>{dbLatency !== null ? `${dbLatency}ms` : "Connected"}</span>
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

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-5 sm:p-8 lg:p-10 flex flex-col bg-zinc-950 overflow-y-auto">
        {/* Top Status HUD */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          <div className="bg-zinc-900/50 border border-white/5 rounded-xl p-3.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
              Articles
            </div>
            <div className="text-xl font-bold text-white font-mono">{existingPosts.length}</div>
          </div>

          <div className="bg-zinc-900/50 border border-white/5 rounded-xl p-3.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
              Portfolio Lock
            </div>
            <div className="text-sm font-semibold flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${maintenanceMode ? "bg-amber-400" : "bg-emerald-400"}`} />
              <span className={maintenanceMode ? "text-amber-400" : "text-emerald-400"}>
                {maintenanceMode ? "Locked" : "Public"}
              </span>
            </div>
          </div>

          <div className="bg-zinc-900/50 border border-white/5 rounded-xl p-3.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
              Journal Lock
            </div>
            <div className="text-sm font-semibold flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${blogMaintenanceMode ? "bg-amber-400" : "bg-emerald-400"}`} />
              <span className={blogMaintenanceMode ? "text-amber-400" : "text-emerald-400"}>
                {blogMaintenanceMode ? "Locked" : "Public"}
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

        {/* TAB: WRITE POST */}
        {activeTab === "write" && (
          <div className="flex-1 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Article Composer</h1>
                <p className="text-xs text-zinc-500 mt-1">Live markdown formatting, image assets, and instant sync.</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="px-5 py-2.5 bg-white hover:bg-zinc-200 text-black font-semibold rounded-lg text-sm transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {isSaving ? <Loader2 size={16} className="animate-spin" /> : <PenLine size={16} />}
                  <span>{isSaving ? "Deploying..." : "Publish Article"}</span>
                </button>
              </div>
            </div>

            {message && (
              <div
                className={`mb-6 p-3.5 rounded-xl text-sm font-medium border flex items-center gap-2.5 ${
                  isError
                    ? "bg-red-500/10 border-red-500/20 text-red-400"
                    : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                }`}
              >
                {isError ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                <span>{message}</span>
              </div>
            )}

            {/* Post Metadata Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                    URL Slug
                  </label>
                  <button
                    type="button"
                    onClick={generateSlugFromTitle}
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

            <div className="space-y-1.5 mb-5">
              <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                Excerpt (SEO Description)
              </label>
              <textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                rows={2}
                placeholder="A concise summary of this technical write-up..."
                className="w-full bg-zinc-900 border border-white/10 rounded-lg px-3.5 py-2 text-white text-sm focus:outline-none focus:border-white/30 resize-none"
              />
            </div>

            {/* Markdown Toolbar & View Switcher */}
            <div className="flex items-center justify-between bg-zinc-900 border border-white/10 rounded-t-xl px-4 py-2 text-xs">
              <div className="flex items-center gap-1 sm:gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                  accept="image/*"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingImage}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded hover:bg-white/10 text-zinc-300 hover:text-white transition-colors disabled:opacity-50"
                  title="Upload image to Supabase storage"
                >
                  {isUploadingImage ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}
                  <span className="hidden sm:inline">Upload Image</span>
                </button>
              </div>

              <div className="flex items-center gap-3 text-zinc-400 font-mono text-[11px]">
                <span>{wordCount} words</span>
                <span>&bull;</span>
                <span>{charCount} chars</span>
                <span>&bull;</span>
                <span className="text-indigo-400">{readingTime}</span>
              </div>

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

            {/* Editor Workspace */}
            <div className="flex-1 flex flex-col md:flex-row border-x border-b border-white/10 rounded-b-xl overflow-hidden min-h-[420px]">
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
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
                  ) : (
                    <p className="text-zinc-600 italic">Live markdown preview will render here...</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: MANAGE POSTS */}
        {activeTab === "manage" && (
          <div className="flex-1 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Published Entries</h1>
                <p className="text-xs text-zinc-500 mt-1">Review, preview, edit, or purge articles from the live database.</p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search articles..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-zinc-900 border border-white/10 rounded-lg pl-9 pr-3.5 py-2 text-sm text-white focus:outline-none focus:border-white/30"
                />
              </div>
            </div>

            <div className="bg-zinc-900/40 border border-white/5 rounded-xl overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-900 border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500 font-semibold font-mono">
                  <tr>
                    <th className="px-5 py-3.5">Title</th>
                    <th className="px-5 py-3.5 hidden md:table-cell">Slug</th>
                    <th className="px-5 py-3.5 hidden sm:table-cell">Published</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredPosts.map((post) => (
                    <tr key={post.slug} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="px-5 py-4 font-medium text-white">
                        <div className="flex items-center gap-2">
                          <span>{post.title}</span>
                          <a
                            href={`/blog/${post.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-zinc-500 hover:text-indigo-400"
                            title="Open live post"
                          >
                            <ExternalLink size={13} />
                          </a>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-zinc-500 font-mono text-xs hidden md:table-cell">
                        {post.slug}
                      </td>
                      <td className="px-5 py-4 text-zinc-500 text-xs hidden sm:table-cell">
                        {new Date(post.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex justify-end gap-3 text-xs font-semibold">
                          <button
                            onClick={() => {
                              setSlug(post.slug);
                              setTitle(post.title || "");
                              setExcerpt(post.excerpt || "");
                              setContent(post.content || "");
                              setActiveTab("write");
                            }}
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
                      <td colSpan={4} className="px-6 py-12 text-center text-zinc-500">
                        {searchQuery ? "No posts match your search query." : "No posts found."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: SYSTEM CONTROL */}
        {activeTab === "system" && (
          <div className="flex-1 max-w-3xl">
            <h1 className="text-2xl font-bold text-white tracking-tight mb-2">System Control Center</h1>
            <p className="text-xs text-zinc-500 mb-8">
              Toggle live maintenance overlays across the digital ecosystem without rebuilding.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Portfolio Switch */}
              <div className="bg-zinc-900/60 border border-white/5 p-6 rounded-2xl flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-white font-semibold">Portfolio Shield</h3>
                    <span className={`w-2.5 h-2.5 rounded-full ${maintenanceMode ? "bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.6)]" : "bg-emerald-400"}`} />
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed mb-6">
                    Controls the zero-latency maintenance overlay on <code className="text-zinc-300">adhi.is-a.dev</code>.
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

              {/* Blog Switch */}
              <div className="bg-zinc-900/60 border border-white/5 p-6 rounded-2xl flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-white font-semibold">Journal Shield</h3>
                    <span className={`w-2.5 h-2.5 rounded-full ${blogMaintenanceMode ? "bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.6)]" : "bg-emerald-400"}`} />
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed mb-6">
                    Controls the zero-latency maintenance overlay on <code className="text-zinc-300">blog.adhi.is-a.dev</code>.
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
          </div>
        )}

        {/* TAB: SECURITY & 2FA */}
        {activeTab === "security" && (
          <div className="flex-1 max-w-3xl">
            <h1 className="text-2xl font-bold text-white tracking-tight mb-2">Security & 2FA</h1>
            <p className="text-xs text-zinc-500 mb-8">
              Enforce cryptographic two-factor authentication on administrative sessions.
            </p>

            <div className="bg-zinc-900/60 border border-white/5 p-6 sm:p-8 rounded-2xl">
              <div className="flex items-center gap-4 mb-6">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                    totpEnrolled ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                  }`}
                >
                  <ShieldCheck size={24} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Time-based One-Time Password (TOTP)</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Status: {totpEnrolled ? (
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
                            >
                              <Copy size={14} />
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
                  <button
                    onClick={unenrollTotp}
                    disabled={totpLoading}
                    className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold transition-colors"
                  >
                    Reset / Re-enroll Authenticator
                  </button>
                  {totpMessage && (
                    <p className="text-xs text-emerald-400 font-medium">{totpMessage}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
