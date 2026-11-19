import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { friendlyAuthError, USERNAME_RE } from "@/lib/auth-errors";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — EcoMap Bhatkal" },
      { name: "description", content: "Sign in or create your EcoMap account to report waste in Bhatkal." },
      { property: "og:title", content: "Sign in — EcoMap Bhatkal" },
      { property: "og:description", content: "Join EcoMap to report and track waste clean-ups." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "in" | "up" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<null | "confirm" | "reset">(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  // Already signed in (e.g. after Google or the email link) → go home.
  useEffect(() => {
    if (session) navigate({ to: "/", replace: true });
  }, [session, navigate]);

  const cleanEmail = email.trim().toLowerCase();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNeedsConfirm(false);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) {
          if (error.message.toLowerCase().includes("email not confirmed")) setNeedsConfirm(true);
          throw error;
        }
        toast.success("Signed in");
        navigate({ to: "/", replace: true });
      } else if (mode === "up") {
        if (!USERNAME_RE.test(username)) throw new Error("Username: 3–20 letters, numbers or _ (no spaces)");
        if (password.length < 8) throw new Error("Password must be at least 8 characters.");
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: window.location.origin, data: { username } },
        });
        if (error) throw error;
        // An existing confirmed email comes back with no identities.
        if (data.user && data.user.identities?.length === 0) throw new Error("This email already has an account. Sign in instead.");
        if (data.session) { toast.success("Welcome to EcoMap!"); navigate({ to: "/", replace: true }); return; }
        setSent("confirm");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setSent("reset");
      }
    } catch (err) {
      toast.error(friendlyAuthError(err instanceof Error ? err.message : "Something went wrong"));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!cleanEmail) { toast.error("Enter your email first"); return; }
    setBusy(true);
    const { error } = await supabase.auth.resend({ type: "signup", email: cleanEmail, options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (error) toast.error(friendlyAuthError(error.message));
    else toast.success(`New confirmation link sent to ${cleanEmail}`);
  }

  async function google() {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) { toast.error(friendlyAuthError(result.error.message)); setBusy(false); return; }
    if (!result.redirected) navigate({ to: "/", replace: true });
  }

  if (sent) {
    return (
      <div className="mx-auto max-w-sm space-y-4 p-6 text-center">
        <MailCheck className="mx-auto h-12 w-12 text-primary" />
        <h1 className="font-display text-2xl font-bold">Check your email</h1>
        <p className="text-sm text-muted-foreground">
          {sent === "confirm"
            ? <>We sent a link to <b>{cleanEmail}</b>. Click it to finish creating your account, then you're signed in.</>
            : <>We sent a password reset link to <b>{cleanEmail}</b>.</>}
        </p>
        <p className="text-xs text-muted-foreground">Not there? Look in your spam or promotions folder.</p>
        {sent === "confirm" && <Button variant="outline" className="w-full" disabled={busy} onClick={resend}>Resend the link</Button>}
        <Button variant="ghost" className="w-full" onClick={() => { setSent(null); setMode("in"); }}>Back to sign in</Button>
      </div>
    );
  }

  const title = mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Reset password";

  return (
    <div className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="font-display text-2xl font-bold">{title}</h1>

      {mode !== "forgot" && (
        <>
          <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={google}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden><path fill="currentColor" d="M21.35 11.1H12v2.98h5.35c-.23 1.4-1.66 4.1-5.35 4.1-3.22 0-5.85-2.67-5.85-5.96S8.78 6.26 12 6.26c1.83 0 3.06.78 3.76 1.45l2.57-2.47C16.68 3.7 14.55 2.75 12 2.75 6.9 2.75 2.75 6.9 2.75 12S6.9 21.25 12 21.25c6.93 0 9.2-4.86 9.2-7.36 0-.5-.05-.88-.12-1.26Z" /></svg>
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or with email<span className="h-px flex-1 bg-border" /></div>
        </>
      )}

      <form onSubmit={submit} className="space-y-4">
        {mode === "up" && (
          <div className="space-y-1">
            <Label htmlFor="u">Username (shown publicly)</Label>
            <Input id="u" value={username} onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))} placeholder="e.g. zaif_eco" autoComplete="username" required />
            <p className="text-xs text-muted-foreground">3–20 letters, numbers or _</p>
          </div>
        )}
        <div className="space-y-1">
          <Label htmlFor="e">Email</Label>
          <Input id="e" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        {mode !== "forgot" && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label htmlFor="p">Password</Label>
              {mode === "in" && <button type="button" className="text-xs text-primary" onClick={() => setMode("forgot")}>Forgot password?</button>}
            </div>
            <div className="relative">
              <Input id="p" type={showPw ? "text" : "password"} minLength={mode === "up" ? 8 : undefined} autoComplete={mode === "up" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="pr-10" required />
              <button type="button" aria-label={showPw ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground" onClick={() => setShowPw(!showPw)}>
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {mode === "up" && <p className="text-xs text-muted-foreground">At least 8 characters</p>}
          </div>
        )}

        {needsConfirm && (
          <div className="rounded-lg border border-warning bg-card p-3 text-sm">
            Your email isn't confirmed yet.{" "}
            <button type="button" className="font-semibold text-primary underline" disabled={busy} onClick={resend}>Send the link again</button>
          </div>
        )}

        <Button className="w-full" disabled={busy}>
          {busy ? "Please wait…" : mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Send reset link"}
        </Button>
      </form>

      {mode === "forgot" ? (
        <button type="button" className="w-full text-sm text-primary" onClick={() => setMode("in")}>Back to sign in</button>
      ) : (
        <button type="button" className="w-full text-sm text-primary" onClick={() => { setMode(mode === "in" ? "up" : "in"); setNeedsConfirm(false); }}>
          {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
        </button>
      )}
    </div>
  );
}
