import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { passwordSchema } from "@/lib/validation";
import { friendlyAuthError } from "@/lib/auth-errors";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — EcoMap Bhatkal" },
      { name: "description", content: "Choose a new password for your EcoMap account." },
      { property: "og:title", content: "Set a new password — EcoMap Bhatkal" },
      { property: "og:description", content: "Reset your EcoMap password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const { recovery, session, loading } = useAuth();
  const ready = recovery && !!session && !loading;
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Choose a valid password."); return; }
    if (!ready) { toast.error("Open a valid password reset link first."); return; }
    if (password !== confirm) { toast.error("The two passwords don't match."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { toast.error(friendlyAuthError(error.message)); return; }
    toast.success("Password updated — you're signed in");
    navigate({ to: "/", replace: true });
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-sm space-y-3 p-6 text-center">
        <h1 className="font-display text-2xl font-bold">Set a new password</h1>
        <p className="text-sm text-muted-foreground">Open this page from the reset link in your email. If the link expired, ask for a new one.</p>
        <Button variant="outline" onClick={() => navigate({ to: "/auth" })}>Back to sign in</Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="font-display text-2xl font-bold">Set a new password</h1>
      <div className="space-y-1"><Label htmlFor="np">New password</Label><Input id="np" maxLength={128} type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
      <div className="space-y-1"><Label htmlFor="cp">Type it again</Label><Input id="cp" maxLength={128} type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required /></div>
      <Button className="w-full" disabled={busy}>{busy ? "Saving…" : "Save new password"}</Button>
    </form>
  );
}
