"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/supabase/auth";

export type ClaimState = { error: string | null };

/**
 * Turns the signed-in account into a faculty account. The database checks
 * that the account's confirmed email is the invited one and that the token
 * matches the approved application.
 */
export async function claimFacultyInvite(_prev: ClaimState, form: FormData): Promise<ClaimState> {
  const token = String(form.get("token") ?? "");
  if (!/^[0-9a-f]{48}$/.test(token)) return { error: "This invitation link is not valid." };

  const { supabase } = await requireProfile({ completed: false, signIn: "/faculty" });
  const { error } = await supabase.rpc("claim_faculty_invite", { p_token: token });
  if (error) {
    return {
      error: ["42501", "22023"].includes(error.code ?? "")
        ? error.message
        : "We couldn't accept the invitation. Please try again.",
    };
  }

  revalidatePath("/", "layout");
  redirect("/dashboard/faculty");
}
