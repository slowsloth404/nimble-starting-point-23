import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth-context";
import type { AppRole } from "@/lib/eco";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — EcoMap Bhatkal" },
      { name: "description", content: "Manage who can run the EcoMap ward offices." },
      { property: "og:title", content: "Admin — EcoMap Bhatkal" },
      { property: "og:description", content: "Manage officials and the staff allow-list." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

type AllowRow = { email: string; role: AppRole; added_at: string };
type RoleRow = { user_id: string; role: AppRole };

const allowlistQuery = queryOptions({
  queryKey: ["admin", "allowlist"],
  queryFn: async () => {
    const { data, error } = await supabase.from("official_emails").select("email, role, added_at").order("added_at");
    if (error) throw error;
    return data as AllowRow[];
  },
});

const allRolesQuery = queryOptions({
  queryKey: ["admin", "roles"],
  queryFn: async () => {
    const { data, error } = await supabase.from("user_roles").select("user_id, role");
    if (error) throw error;
    return data as RoleRow[];
  },
});

const profilesQuery = queryOptions({
  queryKey: ["admin", "profiles"],
  queryFn: async () => {
    const { data, error } = await supabase.from("profiles").select("id, username, points").order("created_at");
    if (error) throw error;
    return data;
  },
});

function AdminPage() {
  const { isAdmin, userId, loading } = useAuth();
  const qc = useQueryClient();
  const allow = useQuery({ ...allowlistQuery, enabled: isAdmin });
  const roles = useQuery({ ...allRolesQuery, enabled: isAdmin });
  const profiles = useQuery({ ...profilesQuery, enabled: isAdmin });

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Extract<AppRole, "official" | "admin">>("official");

  function refreshMine() {
    qc.invalidateQueries({ queryKey: ["me", "roles", userId] });
    qc.invalidateQueries({ queryKey: ["me", "profile", userId] });
  }
  function refreshAll() {
    qc.invalidateQueries({ queryKey: ["admin"] });
    refreshMine();
  }

  const addRole = useMutation({
    mutationFn: async (v: { user: string; role: AppRole }) => {
      const { error } = await supabase.from("user_roles").insert({ user_id: v.user, role: v.role });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Role added"); refreshAll(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeRole = useMutation({
    mutationFn: async (v: { user: string; role: AppRole }) => {
      const { error } = await supabase.from("user_roles").delete().eq("user_id", v.user).eq("role", v.role);
      if (error) throw error;
    },
    onSuccess: (_d, v) => { toast.success(`Removed ${v.role}`); refreshAll(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const addEmail = useMutation({
    mutationFn: async (v: { email: string; role: AppRole }) => {
      const { error } = await supabase.from("official_emails").insert({ email: v.email, role: v.role });
      if (error) throw error;
    },
    onSuccess: (_d, v) => { toast.success(`${v.email} can now get ${v.role} access`); setEmail(""); refreshAll(); },
    onError: (e: Error) => toast.error(e.message.toLowerCase().includes("duplicate") ? "That email is already on the allow-list." : e.message),
  });

  const removeEmail = useMutation({
    mutationFn: async (v: { email: string }) => {
      const { error } = await supabase.from("official_emails").delete().eq("email", v.email);
      if (error) throw error;
    },
    onSuccess: (_d, v) => { toast.success(`Removed ${v.email} from the allow-list`); refreshAll(); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (loading) return <p className="p-6 text-sm">Loading…</p>;
  if (!isAdmin) return <p className="p-6 text-sm">Access denied — admins only.</p>;

  const byUser = new Map<string, AppRole[]>();
  for (const r of roles.data ?? []) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r.role]);
  const allowEmails = new Set((allow.data ?? []).map((a) => a.email.toLowerCase()));

  return (
    <div className="space-y-6 p-4">
      <div>
        <h1 className="font-display text-2xl font-bold">Admin</h1>
        <p className="text-sm text-muted-foreground">Who can run the ward offices. Changes apply immediately.</p>
      </div>

      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <h2 className="font-display text-lg font-bold">Staff allow-list</h2>
        <p className="text-xs text-muted-foreground">An email on this list gets its role automatically when the person signs up and confirms their email.</p>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const clean = email.trim().toLowerCase();
            if (!clean.includes("@") || clean.length < 5) { toast.error("Enter a real email address"); return; }
            addEmail.mutate({ email: clean, role });
          }}
        >
          <Input className="min-w-0 flex-1" type="email" placeholder="name@wardoffice.in" value={email} onChange={(e) => setEmail(e.target.value)} />
          <select className="rounded-md border border-input bg-background px-2 py-1 text-sm" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
            <option value="official">official</option>
            <option value="admin">admin</option>
          </select>
          <Button type="submit" size="sm" disabled={addEmail.isPending}>Add</Button>
        </form>
        <ul className="space-y-1 text-sm">
          {(allow.data ?? []).map((a) => (
            <li key={a.email} className="flex items-center justify-between gap-2">
              <span>{a.email} <span className="rounded bg-muted px-1.5 text-xs">{a.role}</span></span>
              <Button size="sm" variant="ghost" className="text-destructive" disabled={removeEmail.isPending} onClick={() => removeEmail.mutate({ email: a.email })}>Remove</Button>
            </li>
          ))}
          {allow.data?.length === 0 && <li className="text-sm text-muted-foreground">No emails yet.</li>}
        </ul>
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <h2 className="font-display text-lg font-bold">People ({(profiles.data ?? []).length})</h2>
        <ul className="space-y-2">
          {(profiles.data ?? []).map((p) => {
            const rs = byUser.get(p.id) ?? [];
            return (
              <li key={p.id} className="rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">@{p.username} <span className="font-normal text-muted-foreground">· {p.points} pts</span></span>
                  <span className="flex flex-wrap gap-1">
                    {rs.filter((r) => r === "citizen").map((r) => <span key={r} className="rounded bg-muted px-1.5 text-xs">{r}</span>)}
                    {rs.filter((r) => r !== "citizen").map((r) => (
                      <button
                        key={r}
                        type="button"
                        title={`Remove ${r}`}
                        className="rounded bg-muted px-1.5 text-xs"
                        disabled={removeRole.isPending}
                        onClick={() => { if (confirm(`Remove ${r} access from @${p.username}?`)) removeRole.mutate({ user: p.id, role: r }); }}
                      >
                        {r} ×
                      </button>
                    ))}
                    {!rs.includes("official") && <Button size="sm" variant="outline" disabled={addRole.isPending} onClick={() => addRole.mutate({ user: p.id, role: "official" })}>+ official</Button>}
                    {!rs.includes("admin") && <Button size="sm" variant="outline" disabled={addRole.isPending} onClick={() => addRole.mutate({ user: p.id, role: "admin" })}>+ admin</Button>}
                  </span>
                </div>
                {p.id === userId && <p className="mt-1 text-xs text-muted-foreground">This is you.</p>}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-xl border border-dashed border-border p-4 text-sm">
        <h2 className="font-display text-base font-bold">Your account</h2>
        <p className="text-muted-foreground">
          You are signed in as <b>@{(profiles.data ?? []).find((p) => p.id === userId)?.username ?? "you"}</b>.
          {allowEmails.size > 0 && <span className="ml-1">The allow-list currently has {allowEmails.size} email{(allowEmails.size === 1) ? "" : "s"}.</span>}
        </p>
      </section>
    </div>
  );
}
