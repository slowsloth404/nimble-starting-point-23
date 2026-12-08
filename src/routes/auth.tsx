import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/AuthForm";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Sign in — EcoMap Bhatkal" },
    { name: "description", content: "Sign in or register to report waste and track your Bhatkal cleanup tickets." },
    { property: "og:title", content: "Sign in — EcoMap Bhatkal" },
    { property: "og:description", content: "Access your EcoMap citizen account." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AuthForm,
});
