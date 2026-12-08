import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Report = Database["public"]["Tables"]["reports"]["Row"];
export type Ward = Pick<
  Database["public"]["Tables"]["wards"]["Row"],
  "id" | "name" | "center_lat" | "center_lng" | "radius_m"
>;

export const reportsQuery = queryOptions({
  queryKey: ["reports"],
  refetchInterval: 10000,
  queryFn: async () => {
    const { data, error } = await supabase.from("reports").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const wardsQuery = queryOptions({
  queryKey: ["wards"],
  queryFn: async () => {
    // Municipality email addresses are intentionally not granted to client roles.
    const { data, error } = await supabase.from("wards").select("id, name, center_lat, center_lng, radius_m").order("name");
    if (error) throw error;
    return data;
  },
});

export const statsQuery = queryOptions({
  queryKey: ["stats"],
  refetchInterval: 10000,
  queryFn: async () => {
    const { data, error } = await supabase.rpc("public_stats");
    if (error) throw error;
    return data as { total_reports: number; cleaned: number; avg_response_hours: number | null; active_citizens: number; est_waste_kg: number };
  },
});

export const leaderboardQuery = (period: "week" | "all") =>
  queryOptions({
    queryKey: ["leaderboard", period],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("leaderboard", { p_period: period });
      if (error) throw error;
      return data;
    },
  });
