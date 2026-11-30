"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import AdminDashboard from "./AdminDashboard";
import LoginForm from "./LoginForm";

export default function NexusPage() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Initial Session Check
    const checkInitialAuth = async () => {
      try {
        const { data: { session: initialSession } } = await supabase.auth.getSession();
        
        if (!initialSession?.user) {
          setSession(null);
          setLoading(false);
          return;
        }

        // Check if 2FA is required and verified
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verifiedTotp = factors?.totp?.filter((f: any) => f.status === "verified") || [];

        if (verifiedTotp.length > 0) {
          const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (aalData?.currentLevel !== "aal2") {
            // Needs 2FA verification step
            setSession(null);
            setLoading(false);
            return;
          }
        }

        setSession(initialSession);
      } catch {
        setSession(null);
      } finally {
        setLoading(false);
      }
    };

    checkInitialAuth();

    // 2. Auth State Change Listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, currentSession) => {
      if (event === "SIGNED_OUT" || !currentSession) {
        setSession(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-white">
        <div className="w-6 h-6 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-zinc-500 font-mono tracking-widest uppercase">
          Initializing Secure Session...
        </p>
      </div>
    );
  }

  if (!session?.user) {
    return <LoginForm onAuthComplete={(newSession) => setSession(newSession)} />;
  }

  return (
    <AdminDashboard
      user={session.user}
      onLogout={() => {
        setSession(null);
      }}
    />
  );
}
