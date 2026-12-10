import { MetadataRoute } from "next";

import { getAppBaseUrl } from "@/src/core/lib/app-url";
import { createClient } from "@/src/core/lib/supabase/server";

const STATIC_ROUTES = [
  { path: "", changeFrequency: "daily" as const, priority: 1 },
  { path: "/artists", changeFrequency: "daily" as const, priority: 0.8 },
  { path: "/venues", changeFrequency: "daily" as const, priority: 0.8 },
  { path: "/festivals", changeFrequency: "daily" as const, priority: 0.8 },
  { path: "/buscar", changeFrequency: "daily" as const, priority: 0.7 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppBaseUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const supabase = await createClient();
    const [artistsRes, venuesRes, festivalsRes, profilesRes] = await Promise.all([
      supabase.from("artists").select("id, updated_at").eq("is_verified", true).limit(1000),
      supabase.from("venues").select("id, updated_at").eq("is_verified", true).limit(1000),
      supabase.from("festivals").select("id, updated_at").eq("is_verified", true).limit(1000),
      supabase
        .from("profiles")
        .select("username, updated_at")
        .eq("is_public", true)
        .not("username", "is", null)
        .limit(1000),
    ]);

    for (const row of artistsRes.data ?? []) {
      entries.push({
        url: `${baseUrl}/artists/${row.id}`,
        lastModified: row.updated_at ? new Date(row.updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }

    for (const row of venuesRes.data ?? []) {
      entries.push({
        url: `${baseUrl}/venues/${row.id}`,
        lastModified: row.updated_at ? new Date(row.updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }

    for (const row of festivalsRes.data ?? []) {
      entries.push({
        url: `${baseUrl}/festivals/${row.id}`,
        lastModified: row.updated_at ? new Date(row.updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }

    for (const row of profilesRes.data ?? []) {
      if (!row.username) continue;
      entries.push({
        url: `${baseUrl}/u/${encodeURIComponent(row.username)}`,
        lastModified: row.updated_at ? new Date(row.updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.5,
      });
    }
  } catch {
    // Return static routes if database is unreachable during build.
  }

  return entries;
}
