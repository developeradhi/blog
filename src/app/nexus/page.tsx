"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import AdminDashboard from "./AdminDashboard";
import LoginForm from "./LoginForm";

export default function NexusPage() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isAal2Satisfied, setIsAal2Satisfied] = useState(true);

  const checkUserSession = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        setSession(null);
        setLoading(false);
        return;
      }

      // Check MFA requirement
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const verifiedTotp = factors?.totp?.filter((f: any) => f.status === 'verified') || [];

      if (verifiedTotp.length > 0) {
        const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aalData?.currentLevel !== 'aal2') {
          setIsAal2Satisfied(false);
          setSession(session);
          setLoading(false);
          return;
        }
      }

      setIsAal2Satisfied(true);
      setSession(session);
    } catch {
      setSession(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkUserSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setSession(null);
        setIsAal2Satisfied(true);
      } else {
        checkUserSession();
      }
    });

    return () => subscription.unsubscribe();
  }, [checkUserSession]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-white font-mono text-sm tracking-wider">
        Loading secure environment...
      </div>
    );
  }

  if (!session?.user || !isAal2Satisfied) {
    return <LoginForm onLoginSuccess={checkUserSession} />;
  }

  return <AdminDashboard user={session.user} />;
}
