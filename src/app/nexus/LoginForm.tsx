"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Shield, KeyRound, Mail, ScanLine, ArrowRight, Loader2, AlertCircle } from "lucide-react";

export default function LoginForm({
  onAuthComplete,
}: {
  onAuthComplete?: (session: any) => void;
}) {
  const [step, setStep] = useState<"credentials" | "2fa">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [factorId, setFactorId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const cleanEmail = email.trim();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInError) {
        setError(signInError.message || "Invalid email or password.");
        setLoading(false);
        return;
      }

      if (!data.session) {
        setError("Unable to initialize session. Please check your credentials.");
        setLoading(false);
        return;
      }

      // Check MFA Status
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const verifiedTotp = factors?.totp?.filter((f: any) => f.status === "verified") || [];
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (verifiedTotp.length > 0 && aalData?.currentLevel !== "aal2") {
        // Step up to 2FA challenge
        setFactorId(verifiedTotp[0].id);
        setStep("2fa");
        setLoading(false);
        return;
      }

      // No 2FA required or already at AAL2 -> Enter Dashboard
      if (onAuthComplete) {
        onAuthComplete(data.session);
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred during login.");
    } finally {
      setLoading(false);
    }
  };

  const handle2FAVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = mfaCode.replace(/\D/g, "");
    if (cleanCode.length !== 6) {
      setError("Please enter a valid 6-digit authenticator code.");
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
        setError("Invalid 2FA code: " + verifyError.message);
        setLoading(false);
        return;
      }

      // Verification successful: fetch updated AAL2 session
      const { data: { session } } = await supabase.auth.getSession();
      if (onAuthComplete) {
        onAuthComplete(session);
      } else {
        window.location.reload();
      }
    } catch (err: any) {
      setError(err.message || "Failed to verify authenticator token.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[75vh] px-4">
      <div className="w-full max-w-sm bg-zinc-900/60 border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-3 text-emerald-400">
            <Shield size={24} />
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">Nexus OS Admin</h1>
          <p className="text-xs text-zinc-500 mt-0.5">Secure authentication gateway</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
            <AlertCircle size={15} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === "credentials" && (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                Administrator Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@domain.com"
                  className="w-full bg-zinc-950 border border-white/10 rounded-lg py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors"
                  required
                  autoComplete="email"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                Security Password
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-zinc-950 border border-white/10 rounded-lg py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors"
                  required
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-emerald-500 hover:bg-emerald-400 text-black font-bold py-2.5 rounded-lg text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>
        )}

        {step === "2fa" && (
          <form onSubmit={handle2FAVerify} className="space-y-4">
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 text-center">
              <span className="text-xs font-semibold text-emerald-400 flex items-center justify-center gap-1.5">
                <Shield size={14} /> Second Factor Challenge
              </span>
              <p className="text-[11px] text-zinc-400 mt-1">
                Enter the 6-digit code from your authenticator app.
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5 text-center">
                Security Token
              </label>
              <div className="relative">
                <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  className="w-full bg-zinc-950 border border-white/10 rounded-lg py-2.5 pl-9 pr-3 text-center text-white font-mono tracking-widest text-lg focus:outline-none focus:border-emerald-500 transition-colors"
                  required
                  autoFocus
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || mfaCode.length !== 6}
              className="w-full mt-2 bg-emerald-500 hover:bg-emerald-400 text-black font-bold py-2.5 rounded-lg text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Authenticating 2FA...</span>
                </>
              ) : (
                <span>Verify & Open Nexus</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("credentials");
                setMfaCode("");
                setError("");
              }}
              className="w-full text-xs text-zinc-500 hover:text-zinc-300 text-center pt-2 transition-colors"
            >
              Back to Password Sign In
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
