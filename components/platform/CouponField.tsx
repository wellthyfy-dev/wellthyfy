"use client";

import { AlertCircle, Loader2, TicketPercent, X } from "lucide-react";
import { useState, useTransition } from "react";
import { quoteCoupon, type CouponResult } from "@/app/courses/[slug]/actions";
import { formatINR } from "@/lib/platform";

export type AppliedCoupon = Extract<CouponResult, { ok: true }>;

/** "Have a coupon?" box: checks a code with the server and reports the new price. */
export default function CouponField({
  courseId,
  applied,
  onChange,
}: {
  courseId: string;
  applied: AppliedCoupon | null;
  onChange: (coupon: AppliedCoupon | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (applied) {
    return (
      <div className="flex items-start justify-between gap-3 rounded-xl border border-well-200 bg-well-50 px-4 py-3">
        <div className="min-w-0 text-sm">
          <p className="flex items-center gap-2 font-semibold text-well-900">
            <TicketPercent className="size-4 shrink-0" />
            <span className="font-mono">{applied.code}</span> applied
          </p>
          <p className="mt-0.5 text-well-800">
            You save {formatINR(applied.discountInr)}
            {applied.finalInr === 0 && " — this course is free for you"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onChange(null);
            setCode("");
            setError(null);
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-well-900 hover:bg-well-100"
        >
          <X className="size-3.5" />
          Remove
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800 underline underline-offset-4"
      >
        <TicketPercent className="size-4" />
        Have a coupon code?
      </button>
    );
  }

  const apply = () => {
    setError(null);
    startTransition(async () => {
      const result = await quoteCoupon(courseId, code);
      if (result.ok) onChange(result);
      else setError(result.error);
    });
  };

  return (
    <div>
      <label htmlFor="coupon_code" className="text-sm font-semibold text-ink">
        Coupon code
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="coupon_code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            // Don't submit the surrounding UPI form.
            if (e.key === "Enter") {
              e.preventDefault();
              if (code.trim()) apply();
            }
          }}
          maxLength={30}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="e.g. WELCOME20"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "coupon_error" : undefined}
          className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-white px-3 font-mono text-sm uppercase text-ink outline-none focus:border-well-500 focus:ring-2 focus:ring-well-200"
        />
        <button
          type="button"
          onClick={apply}
          disabled={pending || !code.trim()}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/85 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Apply
        </button>
      </div>
      {error && (
        <p id="coupon_error" role="alert" className="mt-2 flex items-start gap-1.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
