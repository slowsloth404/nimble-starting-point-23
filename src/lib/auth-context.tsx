/**
 * Auth state for the whole app: session, profile (username + points) and roles.
 * Roles come from the protected user_roles table — the database decides, not the browser.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "./eco";
import { isRecoveryLink } from "./validation";

type Profile = { id: string; username: string; points: number };

type AuthState = {
  session: Session | null;
  userId: string | null;
  loading: boolean;
  recovery: boolean;
  profile: Profile | null;
  roles: AppRole[];
  isStaff: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    let active = true;
    setRecovery(isRecoveryLink(window.location.hash));
    supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error || !data.user) setSession(null);
      setLoading(false);
    }).catch(() => { if (active) { setSession(null); setLoading(false); } });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") setRecovery(false);
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [queryClient, router]);

  const userId = session?.user.id ?? null;

  const profileQuery = useQuery({
    queryKey: ["me", "profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) throw new Error("Sign in to load your profile.");
      const { data, error } = await supabase.from("profiles").select("id, username, points").eq("id", userId).single();
      if (error) throw error;
      return data as Profile;
    },
  });

  const rolesQuery = useQuery({
    queryKey: ["me", "roles", userId],
    refetchInterval: 15000,
    retry: 1,
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) throw new Error("Sign in to load your roles.");
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
      if (error) throw error;
      return data.map((r) => r.role);
    },
  });

  const roles = rolesQuery.data ?? [];

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    await router.navigate({ to: "/auth", replace: true });
  }

  const value: AuthState = {
    session,
    recovery,
    userId,
    loading: loading || (!!userId && (profileQuery.isLoading || rolesQuery.isLoading)),
    profile: profileQuery.data ?? null,
    roles,
    isStaff: roles.includes("official") || roles.includes("admin"),
    isAdmin: roles.includes("admin"),
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
