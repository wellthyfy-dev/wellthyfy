import { redirect } from "next/navigation";
import { cache } from "react";
import { canUseFacultyArea } from "@/lib/faculty";
import type { Profile } from "@/lib/platform";
import { createClient } from "./server";

export type SessionUser = { id: string; email: string | undefined };

/**
 * Current user plus their profile row, or nulls when signed out.
 *
 * Speed: `getClaims()` verifies the session JWT locally against the project's
 * ES256 signing key (fetched once and cached) instead of a round trip to
 * Supabase Auth, and `cache()` shares one result between a layout and its
 * page within the same request.
 */
export const getSessionProfile = cache(async () => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const claims = auth?.claims;

  if (!claims?.sub) return { supabase, user: null as SessionUser | null, profile: null as Profile | null };

  const user: SessionUser = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : undefined };
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return { supabase, user: user as SessionUser | null, profile: (data as Profile | null) ?? null };
});

/**
 * Gate a page behind sign-in. By default also requires a completed profile,
 * so every dashboard can assume contact details exist.
 */
export async function requireProfile({
  completed = true,
  signIn = "/student",
}: { completed?: boolean; signIn?: string } = {}) {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user || !profile) redirect(signIn);
  if (completed && !profile.profile_completed) redirect("/onboarding");
  return { supabase, user, profile };
}

/**
 * Where "My dashboard" lands: faculty to the faculty area, everyone else to
 * the student dashboard.
 */
export function dashboardHomeFor(profile: Pick<Profile, "role" | "email">) {
  return canUseFacultyArea(profile) ? "/dashboard/faculty" : "/dashboard/student";
}

/** Faculty-only areas. */
export async function requireFaculty() {
  const ctx = await requireProfile({ signIn: "/faculty" });
  if (!canUseFacultyArea(ctx.profile)) redirect("/dashboard");
  return ctx;
}

/**
 * Admin-only areas. Anyone who is not a signed-in admin (signed out, or signed
 * in as a student/faculty) is sent to /admin, which shows the admin sign-in.
 * /admin itself checks with getSessionProfile first, so this never loops.
 */
export async function requireAdmin() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user || !profile?.is_admin) redirect("/admin");
  return { supabase, user, profile };
}
