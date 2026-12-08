import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/AuthForm";

export const Route = createFileRoute("/municipality-login")({
  head: () => ({ meta: [
    { title: "Municipality sign in — EcoMap Bhatkal" },
    { name: "description", content: "Authorized staff access for the EcoMap classroom municipality prototype." },
    { property: "og:title", content: "Municipality sign in — EcoMap Bhatkal" },
    { property: "og:description", content: "Sign in to review waste reports and record cleanup evidence." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <AuthForm municipality />,
});
