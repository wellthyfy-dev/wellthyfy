"use client";

import { AlertCircle, CheckCircle2, Loader2, Plus } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { createCoupon, type CouponFormState } from "@/app/admin/coupons/actions";
import { fieldClass, labelClass } from "./AuthForm";

export default function CouponForm({ courses }: { courses: { id: string; title: string }[] }) {
  const [state, action, pending] = useActionState<CouponFormState, FormData>(createCoupon, {
    error: null,
  });
  const [kind, setKind] = useState<"percent" | "flat">("percent");
  const formRef = useRef<HTMLFormElement>(null);

  // Clear the form after a coupon is saved.
  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setKind("percent");
    }
  }, [state]);

  return (
    <form
      ref={formRef}
      action={action}
      className="grid gap-5 rounded-2xl border border-navy-900/7 bg-white p-6 shadow-soft sm:grid-cols-2"
    >
      <div>
        <label htmlFor="code" className={labelClass}>
          Code
        </label>
        <input
          id="code"
          name="code"
          required
          maxLength={30}
          pattern="[A-Za-z0-9_\-]{3,30}"
          title="3–30 letters, numbers, - or _"
          autoComplete="off"
          spellCheck={false}
          placeholder="WELCOME20"
          className={`${fieldClass} font-mono uppercase`}
        />
        <p className="mt-1.5 text-xs text-ink-soft">Letters, numbers, “-” and “_”. Not case-sensitive.</p>
      </div>

      <div>
        <span className={labelClass}>Discount</span>
        {/* Fixed columns: fieldClass is w-full, so flex sizing can't shrink the select. */}
        <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2">
          <select
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as "percent" | "flat")}
            aria-label="Discount type"
            className={fieldClass}
          >
            <option value="percent">% off</option>
            <option value="flat">₹ off</option>
          </select>
          <input
            name="value"
            type="number"
            required
            min={1}
            max={kind === "percent" ? 100 : undefined}
            step={1}
            inputMode="numeric"
            placeholder={kind === "percent" ? "20" : "500"}
            aria-label={kind === "percent" ? "Percentage off" : "Rupees off"}
            className={fieldClass}
          />
        </div>
        <p className="mt-1.5 text-xs text-ink-soft">100% off makes the course free with this code.</p>
      </div>

      <div>
        <label htmlFor="course_id" className={labelClass}>
          Applies to
        </label>
        <select id="course_id" name="course_id" defaultValue="" className={fieldClass}>
          <option value="">All courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="max_uses" className={labelClass}>
          Usage limit (optional)
        </label>
        <input
          id="max_uses"
          name="max_uses"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          placeholder="Unlimited"
          className={fieldClass}
        />
        <p className="mt-1.5 text-xs text-ink-soft">Total uses across all students. Each student can use a code once.</p>
      </div>

      <div>
        <label htmlFor="starts_on" className={labelClass}>
          Starts (optional)
        </label>
        <input id="starts_on" name="starts_on" type="date" className={fieldClass} />
      </div>

      <div>
        <label htmlFor="expires_on" className={labelClass}>
          Expires (optional)
        </label>
        <input id="expires_on" name="expires_on" type="date" className={fieldClass} />
        <p className="mt-1.5 text-xs text-ink-soft">Valid until the end of this day (India time).</p>
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="description" className={labelClass}>
          Note for the team (optional)
        </label>
        <input
          id="description"
          name="description"
          maxLength={200}
          placeholder="e.g. Diwali campaign, Instagram followers"
          className={fieldClass}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-full bg-well-700 px-6 py-3 text-sm font-semibold text-white hover:bg-well-800 disabled:opacity-70"
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          Create coupon
        </button>
        {state.error && (
          <p role="alert" className="flex items-center gap-2 text-sm font-medium text-red-700">
            <AlertCircle className="size-4 shrink-0" />
            {state.error}
          </p>
        )}
        {state.ok && !pending && (
          <p role="status" className="flex items-center gap-2 text-sm font-medium text-well-800">
            <CheckCircle2 className="size-4 shrink-0" />
            Coupon created.
          </p>
        )}
      </div>
    </form>
  );
}
