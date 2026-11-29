"use client";

import { useEffect, useState, useRef } from "react";
import { 
  ShieldCheck, Loader2, LogOut, Activity, FileText, Server, Eye, 
  Terminal, Plus, X, Save, Edit3, Trash2, Zap, Image as ImageIcon, Link as LinkIcon, Bold, Italic,
  AlertTriangle, CheckCircle, RefreshCw
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { format, subDays } from "date-fns";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface NexusDashboardProps {
  onLogout: () => void;
}

export default function NexusDashboard({ onLogout }: NexusDashboardProps) {
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'telemetry' | 'blog' | 'system'>('telemetry');
  
  // Realtime Telemetry States
  const [totalViews, setTotalViews] = useState<number>(0);
  const [liveIndicator, setLiveIndicator] = useState(false);
  const [chartData, setChartData] = useState<any[]>([]);
  const [dbLatency, setDbLatency] = useState<number>(0);

  // Maintenance & Lockdown States
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [blogMaintenanceMode, setBlogMaintenanceMode] = useState(false);
  const [updatingSettings, setUpdatingSettings] = useState(false);

  // Advanced Blog Engine States
  const [blogPosts, setBlogPosts] = useState<any[]>([]);
  const [isWriting, setIsWriting] = useState(false);
  const [editorMobileTab, setEditorMobileTab] = useState<'write' | 'preview'>('write');
  const [savingPost, setSavingPost] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [newPost, setNewPost] = useState({ 
    id: '', 
    title: '', 
    slug: '', 
    excerpt: '', 
    reading_time: '5 min read', 
    content: '', 
    published: true 
  });
  
  // Security & 2FA Configuration States
  const [totpEnrolled, setTotpEnrolled] = useState(false);
  const [totpQR, setTotpQR] = useState("");
  const [totpFactorId, setTotpFactorId] = useState("");
  const [totpVerifyCode, setTotpVerifyCode] = useState("");
  const [totpMessage, setTotpMessage] = useState("");
  const [enrolling, setEnrolling] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 1. Setup Client Mount & Health Ping
  useEffect(() => {
    setMounted(true);
    const pingDB = async () => {
      const start = Date.now();
      try {
        await supabase.from('page_views').select('id').limit(1);
        setDbLatency(Date.now() - start);
      } catch {
        setDbLatency(-1);
      }
    };
    pingDB();
    const interval = setInterval(pingDB, 10000);
    return () => clearInterval(interval);
  }, []);

  // 2. Main Initialization & WebSockets
  useEffect(() => {
    const initCMS = async () => {
      await Promise.all([
        fetchTelemetry(),
        fetchBlogPosts(),
        fetchSiteSettings(),
        checkTotpStatus()
      ]);
      setLoading(false);
    };
    initCMS();

    // Realtime WebSocket Subscription
    const channel = supabase.channel('nexus_realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'page_views' }, () => {
        setTotalViews(prev => prev + 1);
        setLiveIndicator(true);
        setTimeout(() => setLiveIndicator(false), 2000);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'blog_posts' }, () => {
        fetchBlogPosts();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'site_settings' }, (payload) => {
        if (payload.new) {
          setMaintenanceMode(Boolean(payload.new.is_maintenance_mode));
          setBlogMaintenanceMode(Boolean(payload.new.blog_maintenance_mode));
        }
      })
      .subscribe();

    return () => { 
      supabase.removeChannel(channel); 
    };
  }, []);

  // 3. Keyboard Shortcuts (Ctrl+S / Cmd+S to Save)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's' && isWriting) {
        e.preventDefault();
        handleSavePost();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isWriting, newPost]);

  const fetchTelemetry = async () => {
    try {
      const { count } = await supabase.from('page_views').select('*', { count: 'exact', head: true });
      setTotalViews(count || 0);

      // Aggregate last 7 days visits
      const { data } = await supabase.from('page_views').select('created_at').order('created_at', { ascending: false }).limit(2000);
      
      if (data) {
        const last7Days = Array.from({ length: 7 }, (_, i) => {
          const d = subDays(new Date(), 6 - i);
          return { date: format(d, 'MMM dd'), dateKey: format(d, 'yyyy-MM-dd'), visits: 0 };
        });

        data.forEach((view: any) => {
          if (!view.created_at) return;
          const viewDate = view.created_at.split('T')[0];
          const dayMatch = last7Days.find(d => d.dateKey === viewDate);
          if (dayMatch) dayMatch.visits += 1;
        });
        setChartData(last7Days);
      }
    } catch (e) {
      console.error("Telemetry error:", e);
    }
  };

  const fetchBlogPosts = async () => {
    try {
      const { data } = await supabase.from('blog_posts').select('*').order('created_at', { ascending: false });
      if (data) setBlogPosts(data);
    } catch (e) {
      console.error("Fetch blog posts error:", e);
    }
  };

  const fetchSiteSettings = async () => {
    try {
      const { data } = await supabase.from('site_settings').select('*').eq('id', 1).single();
      if (data) {
        setMaintenanceMode(Boolean(data.is_maintenance_mode));
        setBlogMaintenanceMode(Boolean(data.blog_maintenance_mode));
      }
    } catch (e) {
      console.error("Fetch site settings error:", e);
    }
  };

  const checkTotpStatus = async () => {
    try {
      const { data } = await supabase.auth.mfa.listFactors();
      setTotpEnrolled((data?.totp?.length ?? 0) > 0);
    } catch (e) {
      console.error("Check MFA status error:", e);
    }
  };

  const toggleMaintenance = async (type: 'portfolio' | 'blog') => {
    setUpdatingSettings(true);
    const isPort = type === 'portfolio';
    const current = isPort ? maintenanceMode : blogMaintenanceMode;
    const updatePayload = isPort 
      ? { is_maintenance_mode: !current } 
      : { blog_maintenance_mode: !current };

    const { error } = await supabase.from('site_settings').update(updatePayload).eq('id', 1);
    setUpdatingSettings(false);

    if (error) {
      alert("Failed to toggle lockdown: " + error.message);
    } else {
      if (isPort) setMaintenanceMode(!current);
      else setBlogMaintenanceMode(!current);
    }
  };

  const handleSavePost = async () => {
    if (!newPost.title || !newPost.slug) {
      return alert("Transmission Title and URL Slug are mandatory.");
    }
    setSavingPost(true);
    
    const nowIso = new Date().toISOString();
    const payload: any = {
      title: newPost.title,
      slug: newPost.slug,
      excerpt: newPost.excerpt,
      reading_time: newPost.reading_time || '5 min read',
      content: newPost.content,
      published: newPost.published,
      updated_at: nowIso
    };

    let error;
    if (newPost.id) {
      const res = await supabase.from('blog_posts').update(payload).eq('id', newPost.id);
      error = res.error;
    } else {
      payload.created_at = nowIso;
      const res = await supabase.from('blog_posts').insert([payload]);
      error = res.error;
    }
    
    setSavingPost(false);
    
    if (error) {
      alert("Database error: " + error.message);
    } else {
      setIsWriting(false);
      setNewPost({ id: '', title: '', slug: '', excerpt: '', reading_time: '5 min read', content: '', published: true });
      fetchBlogPosts();
    }
  };

  const editPost = (post: any) => {
    setNewPost({ 
      id: post.id || '',
      title: post.title || '',
      slug: post.slug || '',
      excerpt: post.excerpt || '',
      reading_time: post.reading_time || '5 min read',
      content: post.content || '',
      published: post.published !== false
    });
    setIsWriting(true);
  };

  const deletePost = async (id: string, slug: string) => {
    if (confirm(`CRITICAL: Irrevocably purge transmission "${slug}"?`)) {
      const query = id 
        ? supabase.from('blog_posts').delete().eq('id', id)
        : supabase.from('blog_posts').delete().eq('slug', slug);
      const { error } = await query;
      if (error) {
        alert("Deletion failed: " + error.message);
      } else {
        fetchBlogPosts();
      }
    }
  };

  const insertMarkdown = (prefix: string, suffix: string = '') => {
    if (!textareaRef.current) return;
    const start = textareaRef.current.selectionStart;
    const end = textareaRef.current.selectionEnd;
    const text = newPost.content;
    const before = text.substring(0, start);
    const selected = text.substring(start, end);
    const after = text.substring(end);
    
    setNewPost({
      ...newPost,
      content: `${before}${prefix}${selected}${suffix}${after}`
    });
    
    setTimeout(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(start + prefix.length, end + prefix.length);
    }, 0);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Security check: Validate MIME type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
    if (!validTypes.includes(file.type)) {
      alert("Invalid file format. Please upload JPEG, PNG, WEBP, GIF, or SVG.");
      return;
    }

    // Security check: Size boundary (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert("File exceeds maximum size threshold of 5MB.");
      return;
    }
    
    setUploadingImage(true);
    const rawExt = file.name.split('.').pop()?.toLowerCase() || 'png';
    const safeExt = rawExt.replace(/[^a-z0-9]/g, '');
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${safeExt}`;
    const filePath = `blog_images/${fileName}`;

    const { error, data } = await supabase.storage.from('assets').upload(filePath, file);
    setUploadingImage(false);
    
    if (error) {
      alert("Upload failed. Ensure the 'assets' storage bucket exists in Supabase: " + error.message);
    } else if (data) {
      const { data: { publicUrl } } = supabase.storage.from('assets').getPublicUrl(filePath);
      insertMarkdown(`![${file.name.replace(/[[\]]/g, '')}](${publicUrl})`);
    }
  };

  const startTotpEnrollment = async () => {
    setEnrolling(true);
    setTotpMessage("");
    try {
      // Clean up any unverified factors first
      const { data: factors } = await supabase.auth.mfa.listFactors();
      if (factors?.totp) {
        for (const f of factors.totp) {
          if ((f as any).status !== 'verified') {
            try { await supabase.auth.mfa.unenroll({ factorId: f.id }); } catch {}
          }
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Nexus Admin 2FA" });
      if (error) {
        setTotpMessage(error.message);
        setEnrolling(false);
        return;
      }
      if (data && data.type === 'totp') {
        setTotpQR(data.totp.qr_code);
        setTotpFactorId(data.id);
      }
    } catch (e: any) {
      setTotpMessage("Enrollment initialization error: " + e.message);
    }
    setEnrolling(false);
  };

  const verifyTotpEnrollment = async () => {
    const cleanCode = totpVerifyCode.trim();
    if (!cleanCode || cleanCode.length !== 6) {
      setTotpMessage("Enter a valid 6-digit code.");
      return;
    }
    try {
      let verifyError = null;
      if (supabase.auth.mfa.challengeAndVerify) {
        const res = await supabase.auth.mfa.challengeAndVerify({
          factorId: totpFactorId,
          code: cleanCode
        });
        verifyError = res.error;
      } else {
        const challenge = await supabase.auth.mfa.challenge({ factorId: totpFactorId });
        if (challenge.error) throw challenge.error;
        const res = await supabase.auth.mfa.verify({
          factorId: totpFactorId,
          challengeId: challenge.data.id,
          code: cleanCode
        });
        verifyError = res.error;
      }

      if (!verifyError) {
        setTotpEnrolled(true);
        setTotpMessage("Multi-factor authentication verified and enforced.");
        setTotpQR("");
        setTotpVerifyCode("");
      } else {
        setTotpMessage("Invalid code: " + verifyError.message);
      }
    } catch (e: any) {
      setTotpMessage("Verification failed: " + (e.message || "Unknown error"));
    }
  };

  const unenrollTotp = async () => {
    if (!confirm("De-authorize current 2FA factor? A fresh authenticator setup will be required on next login.")) return;
    setEnrolling(true);
    try {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      if (factors?.totp) {
        for (const factor of factors.totp) {
          await supabase.auth.mfa.unenroll({ factorId: factor.id });
        }
      }
      setTotpEnrolled(false);
      setTotpQR("");
      setTotpFactorId("");
      setTotpMessage("2FA factor removed. You may now re-enroll a fresh authenticator.");
    } catch (e: any) {
      alert("Failed to unenroll: " + e.message);
    }
    setEnrolling(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#070709]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-indigo-500" size={42} />
          <p className="text-xs text-slate-500 font-mono tracking-widest uppercase">Initializing Nexus Grid...</p>
        </div>
      </div>
    );
  }

  // 📝 FULL SCREEN SPLIT-SCREEN WORKSPACE (MOBILE OPTIMIZED)
  if (isWriting) {
    return (
      <div className="fixed inset-0 z-50 bg-[#070709] flex flex-col animate-in fade-in duration-300">
        {/* Editor Header */}
        <header className="min-h-16 border-b border-white/10 bg-black/60 backdrop-blur-lg px-4 sm:px-6 py-2.5 sm:py-0 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-2 sm:gap-4 flex-1 min-w-[200px]">
            <button 
              onClick={() => setIsWriting(false)} 
              className="p-2 -ml-2 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-all flex-shrink-0"
              title="Close Workspace"
            >
              <X size={20}/>
            </button>
            <input 
              type="text" 
              value={newPost.title} 
              onChange={e => setNewPost({...newPost, title: e.target.value})} 
              className="w-full bg-transparent border-none text-base sm:text-xl font-bold text-slate-100 focus:outline-none focus:ring-0 placeholder:text-slate-600" 
              placeholder="Transmission Title..." 
            />
          </div>
          <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
            {/* Mobile Tab Switcher */}
            <div className="flex lg:hidden bg-white/5 border border-white/10 rounded-xl p-1 gap-1">
              <button 
                type="button" 
                onClick={() => setEditorMobileTab('write')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${editorMobileTab === 'write' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                Write
              </button>
              <button 
                type="button" 
                onClick={() => setEditorMobileTab('preview')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${editorMobileTab === 'preview' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                Preview
              </button>
            </div>

            <label className="flex items-center gap-1.5 sm:gap-2 cursor-pointer border-r border-white/10 pr-2.5 sm:pr-4">
              <input 
                type="checkbox" 
                checked={newPost.published} 
                onChange={e => setNewPost({...newPost, published: e.target.checked})} 
                className="w-4 h-4 rounded border-white/20 bg-black/50 text-indigo-500 focus:ring-indigo-500/50 focus:ring-offset-0" 
              />
              <span className="text-xs sm:text-sm font-semibold text-slate-300">Live</span>
            </label>
            <button 
              onClick={handleSavePost} 
              disabled={savingPost} 
              className="px-3.5 sm:px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-all flex items-center gap-1.5 sm:gap-2 shadow-[0_0_15px_rgba(79,70,229,0.4)] disabled:opacity-50 text-xs sm:text-sm"
            >
              {savingPost ? <Loader2 className="animate-spin" size={14}/> : <Save size={14}/>}
              {savingPost ? 'Saving...' : (newPost.id ? 'Update' : 'Deploy')}
            </button>
          </div>
        </header>

        {/* Editor Metadata Bar */}
        <div className="min-h-12 border-b border-white/5 bg-black/30 px-4 sm:px-6 py-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-4 flex-shrink-0">
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-widest">Slug:</span>
            <input 
              type="text" 
              value={newPost.slug} 
              onChange={e => setNewPost({...newPost, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-')})} 
              className="bg-transparent border-none text-xs sm:text-sm font-mono text-indigo-400 focus:outline-none w-44 sm:w-64" 
              placeholder="custom-url-route" 
            />
          </div>
          
          <div className="hidden sm:block w-px h-4 bg-white/10"></div>
          
          <div className="flex items-center gap-2 flex-1">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-widest">Excerpt:</span>
            <input 
              type="text" 
              value={newPost.excerpt} 
              onChange={e => setNewPost({...newPost, excerpt: e.target.value})} 
              className="bg-transparent border-none text-xs sm:text-sm text-slate-300 focus:outline-none flex-1" 
              placeholder="Brief summary..." 
            />
          </div>
        </div>

        {/* Split Screen Workspace on Desktop, Tabbed on Mobile */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left: Markdown Editor */}
          <div className={`w-full lg:w-1/2 flex flex-col border-r border-white/10 bg-[#0a0a0f] ${editorMobileTab === 'write' ? 'flex' : 'hidden lg:flex'}`}>
            {/* Formatting Toolbar */}
            <div className="h-10 border-b border-white/5 bg-black/40 px-2 flex items-center gap-1 overflow-x-auto">
              <button onClick={() => insertMarkdown('**', '**')} className="p-1.5 rounded hover:bg-white/10 text-slate-400 hover:text-white" title="Bold"><Bold size={16}/></button>
              <button onClick={() => insertMarkdown('*', '*')} className="p-1.5 rounded hover:bg-white/10 text-slate-400 hover:text-white" title="Italic"><Italic size={16}/></button>
              <div className="w-px h-4 bg-white/10 mx-1"></div>
              <button onClick={() => insertMarkdown('[', '](https://)')} className="p-1.5 rounded hover:bg-white/10 text-slate-400 hover:text-white" title="Link"><LinkIcon size={16}/></button>
              
              <label className="p-1.5 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer relative" title="Upload Image">
                {uploadingImage ? <Loader2 className="animate-spin" size={16} /> : <ImageIcon size={16}/>}
                <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} disabled={uploadingImage} />
              </label>

              <span className="hidden sm:inline ml-auto text-[10px] text-slate-600 font-mono pr-2">Ctrl+S to save</span>
            </div>
            
            <textarea 
              ref={textareaRef}
              value={newPost.content} 
              onChange={e => setNewPost({...newPost, content: e.target.value})} 
              className="flex-1 w-full bg-transparent border-none p-4 sm:p-6 text-slate-300 focus:outline-none font-mono text-sm leading-relaxed resize-none custom-scrollbar" 
              placeholder="Write raw markdown transmission here..."
            />
          </div>

          {/* Right: Live Preview */}
          <div className={`w-full lg:w-1/2 bg-[#0d0d12] overflow-y-auto p-4 sm:p-8 custom-scrollbar ${editorMobileTab === 'preview' ? 'flex flex-col' : 'hidden lg:block'}`}>
            <div className="max-w-2xl mx-auto w-full prose prose-invert prose-emerald text-sm sm:text-base">
              {newPost.content ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {newPost.content}
                </ReactMarkdown>
              ) : (
                <div className="text-slate-600 text-center mt-20 italic text-sm">Live preview initializing...</div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto relative z-10 flex flex-col lg:flex-row gap-6 lg:gap-8 fade-in p-3 sm:p-6 lg:p-8">
      
      {/* 🔮 SIDEBAR (RESPONSIVE) */}
      <aside className="w-full lg:w-72 flex-shrink-0">
        <div className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6 mb-3 sm:mb-4 border border-indigo-500/20 shadow-[0_0_40px_rgba(99,102,241,0.05)]">
          <div className="flex items-center justify-between lg:justify-start gap-3 mb-4 lg:mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.3)]">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-slate-100 tracking-tight">Nexus CMS</h1>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <div className={`w-2 h-2 rounded-full ${dbLatency >= 0 ? 'bg-emerald-400 animate-pulse' : 'bg-red-500'}`}></div>
                  <p className="text-[10px] text-emerald-400 font-mono tracking-widest uppercase">
                    Connected ({dbLatency >= 0 ? `${dbLatency}ms` : 'OFFLINE'})
                  </p>
                </div>
              </div>
            </div>
          </div>

          <nav className="grid grid-cols-3 gap-2 lg:flex lg:flex-col lg:gap-2.5">
            <button 
              onClick={() => setActiveTab('telemetry')} 
              className={`flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-1.5 sm:gap-3 px-2 sm:px-4 py-2.5 lg:py-3.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${activeTab === 'telemetry' ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shadow-inner' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200 border border-transparent'}`}
            >
              <Activity size={18} /> <span>Telemetry</span>
            </button>
            <button 
              onClick={() => setActiveTab('blog')} 
              className={`flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-1.5 sm:gap-3 px-2 sm:px-4 py-2.5 lg:py-3.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${activeTab === 'blog' ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shadow-inner' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200 border border-transparent'}`}
            >
              <FileText size={18} /> <span>Journal</span>
            </button>
            <button 
              onClick={() => setActiveTab('system')} 
              className={`flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-1.5 sm:gap-3 px-2 sm:px-4 py-2.5 lg:py-3.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${activeTab === 'system' ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shadow-inner' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200 border border-transparent'}`}
            >
              <Server size={18} /> <span>System</span>
            </button>
          </nav>
        </div>

        <button 
          onClick={onLogout} 
          className="w-full flex items-center justify-center gap-2 px-4 py-3 sm:py-4 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-xl sm:rounded-2xl text-xs sm:text-sm transition-all font-bold hover:shadow-[0_0_20px_rgba(239,68,68,0.2)]"
        >
          <LogOut size={16} /> Terminate Link
        </button>
      </aside>

      {/* 🚀 MAIN INTERFACE */}
      <div className="flex-1 min-w-0">
        <div className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-8 lg:p-10 min-h-[500px] border border-white/5 relative overflow-hidden shadow-2xl">
          
          {/* Ambient Glow Decoration */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 blur-[100px] rounded-full pointer-events-none"></div>

          {/* === 1. TELEMETRY TAB === */}
          {activeTab === 'telemetry' && (
            <div className="fade-in relative z-10">
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-3xl font-extrabold text-slate-100 tracking-tight">Traffic Analytics</h2>
                <div className={`px-4 py-1.5 rounded-full text-xs font-bold font-mono border flex items-center gap-2 transition-all duration-300 ${liveIndicator ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 scale-105 shadow-[0_0_20px_rgba(16,185,129,0.4)]' : 'bg-slate-800 border-slate-700 text-slate-400'}`}>
                  <div className={`w-2 h-2 rounded-full ${liveIndicator ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`}></div>
                  WebSockets LIVE
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                <div className="p-8 rounded-3xl bg-black/40 border border-white/5 relative overflow-hidden group hover:border-indigo-500/30 transition-all">
                  <div className="absolute -right-6 -top-6 text-indigo-500/10 group-hover:text-indigo-500/20 transition-all"><Eye size={120}/></div>
                  <div className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-2">Lifetime Views</div>
                  <div className="text-6xl font-black text-indigo-400 font-mono tracking-tighter">{totalViews.toLocaleString()}</div>
                  <div className="text-xs text-indigo-300 mt-4 font-semibold">↑ Realtime database aggregation</div>
                </div>
                
                <div className="p-8 rounded-3xl bg-black/40 border border-white/5 relative overflow-hidden group hover:border-emerald-500/30 transition-all">
                  <div className="absolute -right-6 -top-6 text-emerald-500/10 group-hover:text-emerald-500/20 transition-all"><Zap size={120}/></div>
                  <div className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-2">Network Status</div>
                  <div className="text-4xl font-black text-emerald-400 mt-2">OPTIMAL</div>
                  <div className="text-xs text-emerald-300 mt-4 font-semibold font-mono">Ping: {dbLatency}ms | AAL2 Enforced</div>
                </div>
              </div>

              {/* 📈 RECHARTS TRAFFIC GRAPH */}
              <div className="p-6 rounded-3xl bg-black/40 border border-white/5 mt-4">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6">7-Day Trajectory</h3>
                <div className="h-64 w-full">
                  {mounted ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorVisits" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.5}/>
                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="date" stroke="#475569" fontSize={12} tickLine={false} axisLine={false} />
                        <YAxis stroke="#475569" fontSize={12} tickLine={false} axisLine={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px', color: '#f1f5f9' }} 
                          itemStyle={{ color: '#818cf8', fontWeight: 'bold' }} 
                        />
                        <Area type="monotone" dataKey="visits" stroke="#818cf8" strokeWidth={3} fillOpacity={1} fill="url(#colorVisits)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-600 text-sm font-mono">Loading telemetry graph...</div>
                  )}
                </div>
              </div>

              {/* LIVE MAINTENANCE SWITCHES */}
              <h3 className="text-lg font-semibold mt-10 mb-4 text-slate-300">Security & Infrastructure Lockdown</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between p-5 rounded-2xl bg-white/5 border border-white/10">
                  <div>
                    <div className="font-semibold text-slate-200">Portfolio Lockdown</div>
                    <div className="text-xs text-slate-400 mt-0.5">Toggle maintenance shield on main portfolio.</div>
                    <div className="text-[10px] font-mono mt-2 text-indigo-400">
                      Status: {maintenanceMode ? <span className="text-amber-400 font-bold">LOCKED</span> : <span className="text-emerald-400 font-bold">PUBLIC</span>}
                    </div>
                  </div>
                  <button 
                    onClick={() => toggleMaintenance('portfolio')} 
                    disabled={updatingSettings}
                    className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all disabled:opacity-50 ${
                      maintenanceMode 
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30' 
                        : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    {updatingSettings ? <Loader2 className="animate-spin" size={16} /> : (maintenanceMode ? 'Unlock' : 'Lockdown')}
                  </button>
                </div>

                <div className="flex items-center justify-between p-5 rounded-2xl bg-white/5 border border-white/10">
                  <div>
                    <div className="font-semibold text-slate-200">Journal Lockdown</div>
                    <div className="text-xs text-slate-400 mt-0.5">Toggle maintenance shield on engineering journal.</div>
                    <div className="text-[10px] font-mono mt-2 text-indigo-400">
                      Status: {blogMaintenanceMode ? <span className="text-amber-400 font-bold">LOCKED</span> : <span className="text-emerald-400 font-bold">PUBLIC</span>}
                    </div>
                  </div>
                  <button 
                    onClick={() => toggleMaintenance('blog')} 
                    disabled={updatingSettings}
                    className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all disabled:opacity-50 ${
                      blogMaintenanceMode 
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30' 
                        : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    {updatingSettings ? <Loader2 className="animate-spin" size={16} /> : (blogMaintenanceMode ? 'Unlock' : 'Lockdown')}
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* === 2. BLOG ENGINE TAB === */}
          {activeTab === 'blog' && (
            <div className="fade-in relative z-10">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-3xl font-extrabold text-slate-100 tracking-tight">Transmissions</h2>
                  <p className="text-xs text-slate-400 mt-1">Manage published articles and draft directives.</p>
                </div>
                <button 
                  onClick={() => { 
                    setNewPost({ id: '', title: '', slug: '', excerpt: '', reading_time: '5 min read', content: '', published: true }); 
                    setIsWriting(true); 
                  }} 
                  className="px-5 py-2.5 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/30 transition-all font-bold flex items-center gap-2 text-sm shadow-[0_0_15px_rgba(99,102,241,0.2)]"
                >
                  <Plus size={18}/> Draft Directive
                </button>
              </div>

              {blogPosts.length === 0 ? (
                <div className="text-center p-16 border border-dashed border-white/10 rounded-3xl bg-black/20">
                  <Terminal size={64} className="mx-auto text-slate-600 mb-6" />
                  <h3 className="text-xl font-bold text-slate-300 mb-2">No transmissions logged.</h3>
                  <p className="text-slate-500 text-sm">Initiate a new draft to populate your engineering journal.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {blogPosts.map((post) => (
                    <div key={post.id || post.slug} className="flex flex-col sm:flex-row sm:items-center justify-between p-5 rounded-2xl bg-black/40 border border-white/5 hover:border-indigo-500/40 transition-all group">
                      <div>
                        <div className="flex items-center gap-3 mb-1">
                          <h3 className="font-bold text-lg text-slate-200 group-hover:text-indigo-300 transition-colors">{post.title}</h3>
                          {post.published !== false ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 uppercase tracking-wider">Live</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/20 uppercase tracking-wider">Draft</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 font-mono flex items-center gap-3">
                          <span>{post.created_at ? new Date(post.created_at).toLocaleDateString() : 'Active'}</span>
                          <span className="text-slate-700">•</span>
                          <span className="text-indigo-400/50">/{post.slug}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-4 sm:mt-0">
                        <button 
                          onClick={() => editPost(post)} 
                          className="p-2.5 rounded-xl bg-white/5 text-slate-400 hover:bg-indigo-500/20 hover:text-indigo-300 transition-all" 
                          title="Edit Transmission"
                        >
                          <Edit3 size={18} />
                        </button>
                        <button 
                          onClick={() => deletePost(post.id, post.slug)} 
                          className="p-2.5 rounded-xl bg-white/5 text-slate-400 hover:bg-red-500/20 hover:text-red-400 transition-all" 
                          title="Purge Transmission"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* === 3. SYSTEM CORE TAB === */}
          {activeTab === 'system' && (
            <div className="fade-in relative z-10">
              <h2 className="text-3xl font-extrabold text-slate-100 tracking-tight mb-8">System Architecture</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                <div className="p-6 rounded-3xl bg-black/40 border border-white/5">
                  <div className="flex items-center gap-3 mb-4">
                    <ShieldCheck className="text-emerald-400" size={24}/>
                    <h3 className="text-lg font-bold text-slate-200">Security Gateway</h3>
                  </div>
                  <ul className="space-y-3 text-sm font-mono text-slate-400">
                    <li className="flex justify-between items-center pb-3 border-b border-white/5"><span>AAL Level</span> <span className="text-emerald-400 font-bold">AAL2_ACTIVE</span></li>
                    <li className="flex justify-between items-center pb-3 border-b border-white/5"><span>TOTP Verification</span> <span className="text-emerald-400 font-bold">{totpEnrolled ? 'ENFORCED' : 'ENROLL_READY'}</span></li>
                    <li className="flex justify-between items-center pb-3 border-b border-white/5"><span>Session Security</span> <span className="text-indigo-400 font-bold">HTTP_ONLY / SECURE</span></li>
                  </ul>
                </div>

                <div className="p-6 rounded-3xl bg-black/40 border border-white/5">
                  <div className="flex items-center gap-3 mb-4">
                    <Server className="text-indigo-400" size={24}/>
                    <h3 className="text-lg font-bold text-slate-200">Database Core</h3>
                  </div>
                  <ul className="space-y-3 text-sm font-mono text-slate-400">
                    <li className="flex justify-between items-center pb-3 border-b border-white/5"><span>Provider</span> <span className="text-slate-200">Supabase Cloud</span></li>
                    <li className="flex justify-between items-center pb-3 border-b border-white/5"><span>WebSockets</span> <span className="text-emerald-400 font-bold">CONNECTED</span></li>
                    <li className="flex justify-between items-center pb-3 border-b border-white/5"><span>Latency</span> <span className="text-indigo-400 font-bold">{dbLatency}ms</span></li>
                  </ul>
                </div>
              </div>

              {/* 2FA ENROLLMENT & AUDIT CARD */}
              <div className="p-8 rounded-3xl bg-black/40 border border-white/5 relative overflow-hidden">
                <div className="flex items-center gap-4 mb-6">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${totpEnrolled ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}`}>
                    {totpEnrolled ? <CheckCircle size={24} /> : <AlertTriangle size={24} />}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-200">Time-based One-Time Password (TOTP)</h3>
                    <p className="text-xs text-slate-400">RFC 6238 Standard Authenticator Configuration</p>
                  </div>
                </div>

                {!totpEnrolled ? (
                  <div className="space-y-6">
                    {!totpQR ? (
                      <div>
                        <p className="text-sm text-slate-400 mb-4 leading-relaxed">
                          Your account requires second-factor authentication using Google Authenticator, 1Password, or Authy.
                        </p>
                        <button 
                          onClick={startTotpEnrollment} 
                          disabled={enrolling}
                          className="px-6 py-2.5 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded-xl font-semibold hover:bg-indigo-500/30 transition-all text-sm flex items-center gap-2"
                        >
                          {enrolling ? <Loader2 className="animate-spin" size={16} /> : <RefreshCw size={16} />}
                          Configure New 2FA Device
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col md:flex-row gap-8 items-start">
                        <div className="bg-white p-3 rounded-2xl border border-white/10" dangerouslySetInnerHTML={{ __html: totpQR }} />
                        <div className="flex-1 space-y-4">
                          <p className="text-sm text-slate-400">
                            Scan the QR code with your authenticator application, then enter the generated 6-digit confirmation code below.
                          </p>
                          <div className="flex gap-3">
                            <input 
                              type="text" 
                              maxLength={6} 
                              value={totpVerifyCode} 
                              onChange={e => setTotpVerifyCode(e.target.value)} 
                              placeholder="000000" 
                              className="w-36 bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-slate-200 text-center tracking-widest font-mono focus:border-emerald-500/50 outline-none text-lg" 
                            />
                            <button 
                              onClick={verifyTotpEnrollment} 
                              className="px-5 py-2.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-xl font-semibold hover:bg-emerald-500/30 transition-all text-sm"
                            >
                              Verify & Save
                            </button>
                          </div>
                          {totpMessage && <p className="text-xs font-mono text-emerald-400">{totpMessage}</p>}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="border-t border-white/5 pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-sm text-emerald-400 font-semibold mb-1">MFA Factor Enrolled and Active</p>
                      <p className="text-xs text-slate-500">Every administrative session is bound by AAL2 verification challenges.</p>
                      {totpMessage && <p className="text-xs text-indigo-400 mt-2 font-mono">{totpMessage}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        RFC 6238 ACTIVE
                      </span>
                      <button
                        onClick={unenrollTotp}
                        disabled={enrolling}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 transition-all flex items-center gap-1.5"
                        title="Re-enroll fresh authenticator"
                      >
                        <RefreshCw size={12} /> Reset Factor
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
