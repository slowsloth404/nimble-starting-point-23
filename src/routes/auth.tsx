import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign in — EcoMap" }, { name: "description", content: "Sign in or create your EcoMap account." }, { property: "og:title", content: "Sign in — EcoMap" }, { property: "og:description", content: "Join EcoMap to report waste." }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/" });
      } else {
        if (!/^[a-z0-9_]{3,20}$/i.test(username)) throw new Error("Username: 3–20 letters, numbers or _");
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { username } } });
        if (error) throw error;
        setSent(true);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (sent) return <div className="p-6 text-center"><h1 className="font-display text-2xl font-bold">Check your email</h1><p className="mt-2 text-sm text-muted-foreground">Click the link we sent to {email} to confirm your account.</p></div>;

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="font-display text-2xl font-bold">{mode === "in" ? "Sign in" : "Create account"}</h1>
      {mode === "up" && <div><Label htmlFor="u">Username (shown publicly)</Label><Input id="u" value={username} onChange={(e) => setUsername(e.target.value)} required /></div>}
      <div><Label htmlFor="e">Email</Label><Input id="e" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
      <div><Label htmlFor="p">Password</Label><Input id="p" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
      <Button className="w-full" disabled={busy}>{busy ? "Please wait…" : mode === "in" ? "Sign in" : "Sign up"}</Button>
      <button type="button" className="w-full text-sm text-primary" onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}</button>
    </form>
  );
}
