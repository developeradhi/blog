"use client";

import { useState, useEffect } from "react";
import { Shield, Mail, KeyRound, ArrowRight, Loader2, ScanLine, AlertOctagon, RefreshCw, Key } from "lucide-react";
import { supabase } from "@/lib/supabase";
import NexusDashboard from "./NexusDashboard";

const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

const withTimeout = <T,>(promise: Promise<T>, ms: number = 10000): Promise<T> => {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Network timeout: Auth service unreachable.")), ms);
    promise
      .then(res => { clearTimeout(timer); resolve(res); })
      .catch(err => { clearTimeout(timer); reject(err); });
  });
};

export default function NexusPage() {
  const [authState, setAuthState] = useState<'loading' | 'login' | 'enroll' | '2fa' | 'locked' | 'authenticated'>('loading');
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [factorId, setFactorId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lockoutTimeLeft, setLockoutTimeLeft] = useState(0);

  useEffect(() => {
    // 1. Check Rate Limiting first
    const checkRateLimit = () => {
      try {
        const lockoutUntil = localStorage.getItem('auth_lockout_until');
        if (lockoutUntil) {
          const timeRemaining = parseInt(lockoutUntil) - Date.now();
          if (timeRemaining > 0) {
            setLockoutTimeLeft(Math.ceil(timeRemaining / 60000));
            setAuthState('locked');
            return true;
          } else {
            localStorage.removeItem('auth_lockout_until');
            localStorage.removeItem('auth_attempts');
          }
        }
      } catch {
        // Safe localStorage fallback
      }
      return false;
    };

    if (!checkRateLimit()) {
      checkSession();
    }
  }, []);

  const checkSession = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        setAuthState('login');
        return;
      }

      // Check MFA factors & assurance level
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) {
        console.error("List factors error:", factorsError);
        setAuthState('login');
        return;
      }

      const allTotp = factors?.totp || [];
      const verifiedTotp = allTotp.filter((f: any) => f.status === 'verified');
      const unverifiedTotp = allTotp.filter((f: any) => f.status === 'unverified');

      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      const currentLevel = aalData?.currentLevel;

      if (verifiedTotp.length > 0) {
        // User has verified TOTP enrolled
        if (currentLevel === 'aal2') {
          // Already verified in this session
          setAuthState('authenticated');
        } else {
          // Step-up required: must challenge and verify
          setFactorId(verifiedTotp[0].id);
          setAuthState('2fa');
        }
      } else {
        // No verified TOTP factor exists. Enforce mandatory 2FA enrollment!
        // First clean up any unverified stale factors
        for (const unv of unverifiedTotp) {
          try {
            await supabase.auth.mfa.unenroll({ factorId: unv.id });
          } catch {}
        }
        await setupEnrollment();
      }
    } catch (err: any) {
      console.error("Session verification error:", err);
      setAuthState('login');
    }
  };

  const setupEnrollment = async () => {
    setLoading(true);
    setError("");
    try {
      // Clean up any existing unverified factors first
      const { data: factors } = await supabase.auth.mfa.listFactors();
      if (factors?.totp) {
        for (const factor of factors.totp) {
          if ((factor as any).status !== 'verified') {
            try { await supabase.auth.mfa.unenroll({ factorId: factor.id }); } catch {}
          }
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Nexus Admin 2FA'
      });

      if (error) {
        setError(error.message);
        setAuthState('login');
        setLoading(false);
        return;
      }

      if (data && data.type === 'totp') {
        setQrCode(data.totp.qr_code);
        setFactorId(data.id);
        setAuthState('enroll');
      }
    } catch (err: any) {
      setError(err.message || "Failed to initiate MFA enrollment.");
      setAuthState('login');
    }
    setLoading(false);
  };

  const handleFailedAttempt = () => {
    try {
      let attempts = parseInt(localStorage.getItem('auth_attempts') || '0');
      attempts += 1;
      localStorage.setItem('auth_attempts', attempts.toString());
      
      if (attempts >= MAX_ATTEMPTS) {
        const lockoutTime = Date.now() + (LOCKOUT_MINUTES * 60 * 1000);
        localStorage.setItem('auth_lockout_until', lockoutTime.toString());
        setLockoutTimeLeft(LOCKOUT_MINUTES);
        setAuthState('locked');
      } else {
        setError(`Authentication failed. ${MAX_ATTEMPTS - attempts} attempts remaining.`);
      }
    } catch {
      setError("Authentication failed. Access restricted.");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { error: signInError } = await withTimeout(supabase.auth.signInWithPassword({ email, password }));
      if (signInError) {
        handleFailedAttempt();
      } else {
        try {
          localStorage.removeItem('auth_attempts');
          localStorage.removeItem('auth_lockout_until');
        } catch {}
        await checkSession();
      }
    } catch (err: any) {
      setError(err.message || "Authentication request timed out.");
    }
    
    setLoading(false);
  };

  const handleEnrollVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = totp.trim();
    if (!cleanCode || cleanCode.length !== 6) {
      setError("Please enter the complete 6-digit verification code.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      let verifyError = null;
      if (supabase.auth.mfa.challengeAndVerify) {
        const res = await withTimeout(supabase.auth.mfa.challengeAndVerify({
          factorId,
          code: cleanCode
        }));
        verifyError = res.error;
      } else {
        const { data: challenge, error: chErr } = await withTimeout(supabase.auth.mfa.challenge({ factorId }));
        if (chErr) throw chErr;
        const res = await withTimeout(supabase.auth.mfa.verify({
          factorId,
          challengeId: challenge.id,
          code: cleanCode
        }));
        verifyError = res.error;
      }

      if (verifyError) {
        handleFailedAttempt();
      } else {
        try {
          localStorage.removeItem('auth_attempts');
          localStorage.removeItem('auth_lockout_until');
        } catch {}
        setTotp("");
        await checkSession();
      }
    } catch (err: any) {
      setError(err.message || "MFA enrollment verification failed.");
    }
    setLoading(false);
  };

  const handle2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = totp.trim();
    if (!cleanCode || cleanCode.length !== 6) {
      setError("Please enter the complete 6-digit authenticator code.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      let targetFactorId = factorId;
      if (!targetFactorId) {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verified = factors?.totp?.find((f: any) => f.status === 'verified');
        if (verified) {
          targetFactorId = verified.id;
          setFactorId(verified.id);
        } else {
          setError("No verified factor found. Re-initiating enrollment...");
          await setupEnrollment();
          setLoading(false);
          return;
        }
      }

      let verifyError = null;
      if (supabase.auth.mfa.challengeAndVerify) {
        const res = await withTimeout(supabase.auth.mfa.challengeAndVerify({
          factorId: targetFactorId,
          code: cleanCode
        }));
        verifyError = res.error;
      } else {
        const { data: challenge, error: chErr } = await withTimeout(supabase.auth.mfa.challenge({ factorId: targetFactorId }));
        if (chErr) throw chErr;
        const res = await withTimeout(supabase.auth.mfa.verify({
          factorId: targetFactorId,
          challengeId: challenge.id,
          code: cleanCode
        }));
        verifyError = res.error;
      }

      if (verifyError) {
        handleFailedAttempt();
      } else {
        try {
          localStorage.removeItem('auth_attempts');
          localStorage.removeItem('auth_lockout_until');
        } catch {}
        setTotp("");
        await checkSession();
      }
    } catch (err: any) {
      setError(err.message || "Second factor verification timed out.");
    }
    setLoading(false);
  };

  const handleReset2FA = async () => {
    if (!confirm("Reset second-factor authentication and generate a new QR code?")) return;
    setLoading(true);
    setError("");
    try {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      if (factors?.totp) {
        for (const factor of factors.totp) {
          try { await supabase.auth.mfa.unenroll({ factorId: factor.id }); } catch {}
        }
      }
      setTotp("");
      await setupEnrollment();
    } catch (err: any) {
      setError(err.message);
    }
    setLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setAuthState('login');
    setEmail("");
    setPassword("");
    setTotp("");
    setError("");
  };

  if (authState === 'loading') {
    return (
      <main className="min-h-screen flex items-center justify-center p-4 bg-[#070709]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-indigo-500" size={36} />
          <p className="text-xs text-slate-500 font-mono tracking-widest uppercase">Connecting to Secure Protocol...</p>
        </div>
      </main>
    );
  }

  if (authState === 'authenticated') {
    return (
      <main className="min-h-screen p-0 md:p-4 bg-[#070709] text-slate-200 relative overflow-hidden">
        <div className="ambient-glow"></div>
        <div className="noise-overlay"></div>
        <NexusDashboard onLogout={handleLogout} />
      </main>
    );
  }

  if (authState === 'locked') {
    return (
      <main className="min-h-screen flex items-center justify-center p-4 bg-[#070709] relative overflow-hidden">
        <div className="ambient-glow" style={{ background: 'radial-gradient(circle, rgba(239, 68, 68, 0.05) 0%, transparent 70%)' }}></div>
        <div className="noise-overlay"></div>
        <div className="glass-panel rounded-3xl p-6 sm:p-8 w-full max-w-md relative z-10 fade-in shadow-2xl text-center border-red-500/20">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-6 text-red-400">
            <AlertOctagon size={32} />
          </div>
          <h1 className="text-2xl font-bold text-slate-100 mb-2">Access Temporarily Suspended</h1>
          <p className="text-slate-400 text-sm mb-6">
            Multiple failed authentication attempts detected. This terminal has been locked for security purposes.
          </p>
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 py-3 px-4 rounded-xl font-mono text-sm inline-block mx-auto">
            Lockout lifts in: {lockoutTimeLeft} minutes
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-[#070709] relative overflow-hidden">
      <div className="ambient-glow"></div>
      <div className="noise-overlay"></div>
      
      <div className="glass-panel rounded-3xl p-6 sm:p-8 w-full max-w-md relative z-10 fade-in shadow-2xl border border-white/10">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-4 text-indigo-400 shadow-[0_0_30px_rgba(99,102,241,0.2)]">
            <Shield size={32} />
          </div>
          <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-slate-100 to-indigo-400">
            Nexus Command
          </h1>
          <p className="text-slate-400 text-sm mt-2 text-center">
            Restricted Access. Verify identity to initialize administrative console.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center font-mono">
            {error}
          </div>
        )}

        {authState === "login" && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Administrator Identifier
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@domain.com"
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-slate-200 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-all placeholder:text-slate-600"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 mt-4">
                Security Keyphrase
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-slate-200 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-all placeholder:text-slate-600"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-6 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/30 rounded-xl py-3 font-semibold transition-all flex items-center justify-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : "Authenticate Protocol"}
              {!loading && <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />}
            </button>
          </form>
        )}

        {authState === "enroll" && (
          <form onSubmit={handleEnrollVerify} className="space-y-4">
            <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl mb-4 text-center">
              <span className="text-xs text-indigo-300 font-semibold flex items-center justify-center gap-1.5">
                <Key size={14} /> Mandatory Two-Factor Setup
              </span>
              <p className="text-[11px] text-slate-400 mt-1">Scan this QR Code in Google Authenticator or 1Password.</p>
            </div>
            
            <div className="flex justify-center mb-4 bg-white p-4 rounded-2xl border border-white/20 shadow-inner overflow-hidden [&>svg]:max-w-[200px] [&>svg]:w-full [&>svg]:h-auto" dangerouslySetInnerHTML={{ __html: qrCode }}></div>
            
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 text-center">
                Enter 6-Digit Authenticator Code
              </label>
              <div className="relative">
                <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input
                  type="text"
                  value={totp}
                  onChange={(e) => setTotp(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-slate-200 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 transition-all placeholder:text-slate-600 text-center tracking-widest text-xl font-mono"
                  maxLength={6}
                  autoFocus
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading || totp.length !== 6}
              className="w-full mt-4 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 rounded-xl py-3 font-semibold transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : "Finalize & Enforce 2FA"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-xs text-slate-500 hover:text-slate-400 text-center mt-2"
            >
              Cancel & Log Out
            </button>
          </form>
        )}

        {authState === "2fa" && (
          <form onSubmit={handle2FA} className="space-y-4">
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl mb-4 text-center">
              <span className="text-xs text-emerald-300 font-semibold flex items-center justify-center gap-1.5">
                <Shield size={14} /> Second Factor Challenge (AAL2)
              </span>
              <p className="text-[11px] text-slate-400 mt-1">Open your authenticator app and enter the code for Nexus Admin.</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 text-center">
                Authenticator Security Token
              </label>
              <div className="relative">
                <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input
                  type="text"
                  value={totp}
                  onChange={(e) => setTotp(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-slate-200 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 transition-all placeholder:text-slate-600 text-center tracking-widest text-xl font-mono"
                  maxLength={6}
                  autoFocus
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading || totp.length !== 6}
              className="w-full mt-4 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 rounded-xl py-3 font-semibold transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : "Verify Identity"}
            </button>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleReset2FA}
                disabled={loading}
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors"
              >
                <RefreshCw size={12} /> Reset / Re-Enroll 2FA
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs text-slate-500 hover:text-slate-400"
              >
                Sign Out
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
