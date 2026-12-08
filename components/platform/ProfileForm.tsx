"use client";

import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/platform";
import { fieldClass, labelClass } from "./AuthForm";

/**
 * Contact details. "onboarding" (first time) continues to the
 * dashboard; "edit" (from /dashboard/profile) saves in place and confirms.
 */
export default function ProfileForm({
  profile,
  mode = "onboarding",
}: {
  profile: Profile;
  mode?: "onboarding" | "edit";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    setSaved(false);

    const supabase = createClient();

    try {
      const payload = {
        full_name: String(form.get("full_name") ?? "").trim(),
        phone: String(form.get("phone") ?? "").trim(),
        whatsapp: String(form.get("whatsapp") ?? "").trim(),
        address: String(form.get("address") ?? "").trim(),
        profile_completed: true,
      };

      const { error: updateError } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", profile.id);

      if (updateError) throw new Error(updateError.message);

      if (mode === "edit") {
        setSaved(true);
        setBusy(false);
        router.refresh();
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="full_name" className={labelClass}>
          Full name
        </label>
        <input
          id="full_name"
          name="full_name"
          type="text"
          required
          defaultValue={profile.full_name ?? ""}
          autoComplete="name"
          className={fieldClass}
        />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="email" className={labelClass}>
          Email
        </label>
        <input
          id="email"
          type="email"
          value={profile.email}
          readOnly
          className={`${fieldClass} cursor-not-allowed bg-navy-50/60 text-ink-soft`}
        />
        <p className="mt-1.5 text-xs text-ink-soft">This is the address you signed in with.</p>
      </div>

      <div>
        <label htmlFor="phone" className={labelClass}>
          Phone number
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          required
          inputMode="tel"
          defaultValue={profile.phone ?? ""}
          placeholder="+91 00000 00000"
          autoComplete="tel"
          className={fieldClass}
        />
      </div>

      <div>
        <label htmlFor="whatsapp" className={labelClass}>
          WhatsApp number
        </label>
        <input
          id="whatsapp"
          name="whatsapp"
          type="tel"
          required
          inputMode="tel"
          defaultValue={profile.whatsapp ?? ""}
          placeholder="+91 00000 00000"
          className={fieldClass}
        />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="address" className={labelClass}>
          Address
        </label>
        <textarea
          id="address"
          name="address"
          required
          rows={3}
          defaultValue={profile.address ?? ""}
          placeholder="House / street, area, city, state, PIN"
          className={`${fieldClass} resize-y`}
        />
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 sm:col-span-2"
        >
          <AlertCircle className="mt-0.5 size-4.5 shrink-0 text-red-600" />
          {error}
        </p>
      )}

      {saved && (
        <p
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-well-200 bg-well-50 px-4 py-3 text-sm font-medium text-well-800 sm:col-span-2"
        >
          <CheckCircle2 className="mt-0.5 size-4.5 shrink-0 text-well-600" />
          Your profile has been updated.
        </p>
      )}

      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-well-700 px-7 py-4 text-base font-semibold text-white shadow-glow-green transition-all duration-300 hover:shadow-lift disabled:translate-y-0 disabled:opacity-70"
        >
          {busy ? (
            <>
              <Loader2 className="size-4.5 animate-spin" />
              Saving…
            </>
          ) : (
            <>
              {mode === "edit" ? "Save changes" : "Save and continue"}
              <CheckCircle2 className="size-4.5" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
