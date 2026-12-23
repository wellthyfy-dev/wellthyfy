"use client";

import { AlertCircle, BadgeCheck, Loader2 } from "lucide-react";
import { useActionState } from "react";
import { claimFacultyInvite, type ClaimState } from "@/app/faculty/join/actions";

/** For a signed-in account on the invited email: becomes faculty in one click. */
export default function AcceptInviteButton({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ClaimState, FormData>(claimFacultyInvite, {
    error: null,
  });

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="token" value={token} />
      {state.error && (
        <p
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          <AlertCircle className="mt-0.5 size-4.5 shrink-0 text-red-600" />
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-well-700 px-7 py-3.5 text-base font-semibold text-white transition-all hover:bg-well-800 disabled:opacity-70"
      >
        {pending ? <Loader2 className="size-4.5 animate-spin" /> : <BadgeCheck className="size-4.5" />}
        Accept and open my faculty dashboard
      </button>
    </form>
  );
}
