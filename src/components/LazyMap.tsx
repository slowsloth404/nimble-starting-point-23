import { lazy, Suspense, type ComponentProps } from "react";
import { ClientOnly } from "@tanstack/react-router";
const ReportsMap = lazy(() => import("./ReportsMap"));
export function LazyMap(props: ComponentProps<typeof ReportsMap>) {
  const fb = <div style={{ height: props.height ?? "70vh" }} className="w-full animate-pulse bg-muted" />;
  return <ClientOnly fallback={fb}><Suspense fallback={fb}><ReportsMap {...props} /></Suspense></ClientOnly>;
}
