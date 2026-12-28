"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
  Shield,
  KeyRound,
  Mail,
  ScanLine,
  ArrowRight,
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";

const LOCKOUT_KEY = "nexus_auth_lockout";
const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

export default function LoginForm({
  onAuthComplete,
}: {
  onAuthComplete?: (session: any) => void;
}) {
  const [step, setStep] = useState<"credentials" | "2fa">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [factorId, setFactorId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lockSecondsLeft, setLockSecondsLeft] = useState(0);

  // Restore any active brute-force cooldown on mount
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(LOCKOUT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.until && parsed.until > Date.now()) {
          setLockSecondsLeft(Math.ceil((parsed.until - Date.now()) / 1000));
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (lockSecondsLeft <= 0) return;
    const t = setInterval(() => {
      setLockSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [lockSecondsLeft]);

  const recordFailedAttempt = () => {
    try {
      const raw = sessionStorage.getItem(LOCKOUT_KEY);
      const parsed = raw ? JSON.parse(raw) : { count: 0, until: 0 };
      const nextCount = (parsed.count || 0) + 1;
      if (nextCount >= MAX_ATTEMPTS) {
        const until = Date.now() + LOCKOUT_SECONDS * 1000;
        sessionStorage.setItem(LOCKOUT_KEY, JSON.stringify({ count: 0, until }));
        setLockSecondsLeft(LOCKOUT_SECONDS);
        setError(`Too many failed attempts. Locked for ${LOCKOUT_SECONDS}s.`);
        return;
      }
      sessionStorage.setItem(LOCKOUT_KEY, JSON.stringify({ count: nextCount, until: 0 }));
    } catch {}
  };

  const clearAttempts = () => {
    try {
      sessionStorage.removeItem(LOCKOUT_KEY);
    } catch {}
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockSecondsLeft > 0) return;
    setError("");
    setLoading(true);

    try {
      const cleanEmail = email.trim();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInError || !data.session) {
        recordFailedAttempt();
        // Generic anti-enumeration message
        setError((prev) =>
          prev.includes("Locked for") ? prev : "Invalid email or password."
        );
        setLoading(false);
        return;
      }

      clearAttempts();

      const { data: factors } = await supabase.auth.mfa.listFactors();
      const verifiedTotp = factors?.totp?.filter((f: any) => f.status === "verified") || [];
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (verifiedTotp.length > 0 && aalData?.currentLevel !== "aal2") {
        setFactorId(verifiedTotp[0].id);
        setStep("2fa");
        setLoading(false);
        return;
      }

      if (onAuthComplete) {
        onAuthComplete(data.session);
      }
    } catch {
      setError("Authentication service unavailable. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async (rawCode: string) => {
    const cleanCode = rawCode.replace(/\D/g, "");
    if (cleanCode.length !== 6) {
      setError("Enter a valid 6-digit authenticator code.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: cleanCode,
      });

      if (verifyError) {
        recordFailedAttempt();
        setMfaCode("");
        setError("Invalid or expired verification code.");
        setLoading(false);
        return;
      }

      clearAttempts();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (onAuthComplete) {
        onAuthComplete(session);
      } else {
        window.location.reload();
      }
    } catch {
      setError("Failed to verify authenticator token.");
    } finally {
      setLoading(false);
    }
  };

  const handle2FAVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    await verifyCode(mfaCode);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 bg-[#070709]">
      <div className="w-full max-w-sm bg-zinc-950 border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl">
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-7">
          <img
            src="/logo.png"
            alt="Nexus OS"
            width={44}
            height={44}
            className="w-11 h-11 rounded-xl object-cover border border-white/10 mb-3.5"
          />
          <h1 className="text-lg font-bold text-white tracking-tight">Nexus OS</h1>
          <p className="text-[11px] font-mono uppercase tracking-widest text-zinc-500 mt-1">
            {step === "credentials" ? "Restricted Admin Gateway" : "AAL2 Step-Up Challenge"}
          </p>
        </div>

        {/* Error / Lockout Alert */}
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
            {lockSecondsLeft > 0 ? (
              <Lock size={14} className="flex-shrink-0" />
            ) : (
              <AlertCircle size={14} className="flex-shrink-0" />
            )}
            <span>
              {lockSecondsLeft > 0
                ? `Too many attempts. Retry in ${lockSecondsLeft}s.`
                : error}
            </span>
          </div>
        )}

        {step === "credentials" && (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                Administrator Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={15} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@domain.com"
                  className="w-full bg-zinc-900/70 border border-white/10 rounded-lg py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40 transition-colors"
                  required
                  disabled={lockSecondsLeft > 0}
                  autoComplete="email"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={15} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-zinc-900/70 border border-white/10 rounded-lg py-2.5 pl-9 pr-10 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40 transition-colors"
                  required
                  disabled={lockSecondsLeft > 0}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 transition-colors"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || lockSecondsLeft > 0}
              className="w-full mt-2 bg-white hover:bg-zinc-200 text-black font-semibold py-2.5 rounded-lg text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {loading ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Authenticating...</span>
                </>
              ) : lockSecondsLeft > 0 ? (
                <>
                  <Lock size={14} />
                  <span>Locked ({lockSecondsLeft}s)</span>
                </>
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>
        )}

        {step === "2fa" && (
          <form onSubmit={handle2FAVerify} className="space-y-4">
            <div className="bg-zinc-900/80 border border-white/10 rounded-lg p-3 text-center">
              <span className="text-xs font-semibold text-white flex items-center justify-center gap-1.5">
                <Shield size={13} /> Two-Factor Verification
              </span>
              <p className="text-[11px] text-zinc-400 mt-1">
                Enter the 6-digit TOTP code. Auto-submits on the 6th digit.
              </p>
            </div>

            <div>
              <div className="relative">
                <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={15} />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setMfaCode(digits);
                    if (digits.length === 6 && !loading && lockSecondsLeft === 0) {
                      verifyCode(digits);
                    }
                  }}
                  placeholder="000000"
                  className="w-full bg-zinc-900/70 border border-white/10 rounded-lg py-3 pl-9 pr-3 text-center text-white font-mono tracking-[0.45em] text-lg focus:outline-none focus:border-white/40 transition-colors"
                  required
                  autoFocus
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || mfaCode.length !== 6 || lockSecondsLeft > 0}
              className="w-full bg-white hover:bg-zinc-200 text-black font-semibold py-2.5 rounded-lg text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {loading ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Verifying Token...</span>
                </>
              ) : (
                <span>Verify &amp; Enter Nexus</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("credentials");
                setMfaCode("");
                setError("");
              }}
              className="w-full text-xs text-zinc-500 hover:text-zinc-200 text-center pt-1 transition-colors"
            >
              Back to password sign in
            </button>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-zinc-600 uppercase tracking-wider">
          <span>No-Index Protected</span>
          <span>Rate Limited</span>
        </div>
      </div>
    </div>
  );
}
