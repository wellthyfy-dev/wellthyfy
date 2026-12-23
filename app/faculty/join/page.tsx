import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import AcceptInviteButton from "@/components/platform/AcceptInviteButton";
import FacultyJoinForm from "@/components/platform/FacultyJoinForm";
import { AuthShell } from "@/components/platform/AuthShell";
import { getSessionProfile } from "@/lib/supabase/auth";
import { createPublicClient } from "@/lib/supabase/public";

// Private invitation page: not linked anywhere, never indexed, and useless
// without the token that is emailed to an approved applicant.
export const metadata: Metadata = {
  title: "Create your faculty account",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function FacultyJoinPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  let invite: { email: string; full_name: string; has_account: boolean } | null = null;
  if (token && /^[0-9a-f]{48}$/.test(token)) {
    const { data } = await createPublicClient().rpc("get_faculty_invite", { p_token: token });
    invite = (data as { email: string; full_name: string; has_account: boolean }[] | null)?.[0] ?? null;
  }

  if (!invite || !token) {
    return (
      <AuthShell
        role="faculty"
        title="Invitation not valid"
        subtitle="This link is incorrect, has expired, or has already been used."
        footer={
          <p>
            Already created your account?{" "}
            <Link
              href="/faculty"
              className="font-semibold text-navy-800 underline decoration-gold-400 decoration-2 underline-offset-4 hover:text-well-700"
            >
              Faculty sign in
            </Link>
          </p>
        }
      >
        <div className="rounded-2xl border border-gold-200 bg-gold-50 p-5">
          <KeyRound className="size-6 text-gold-700" />
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            Faculty accounts are created from the private link in your approval email. If you
            think this is a mistake, reply to that email and we will help.
          </p>
        </div>
      </AuthShell>
    );
  }

  const { user } = await getSessionProfile();
  const signedInEmail = user?.email?.toLowerCase() ?? null;
  const invitedEmail = invite.email.toLowerCase();
  const joinPath = `/faculty/join?token=${token}`;
  const linkClass =
    "font-semibold text-navy-800 underline decoration-gold-400 decoration-2 underline-offset-4 hover:text-well-700";

  // Signed in on the invited email: accept in one click.
  if (signedInEmail === invitedEmail) {
    return (
      <AuthShell
        role="faculty"
        title="Accept your faculty invitation"
        subtitle={`You're signed in as ${invite.email}.`}
      >
        <p className="mb-5 text-sm leading-relaxed text-ink-soft">
          Your application has been approved. Accept the invitation to turn this account into your
          faculty account. Any courses you are enrolled in stay with you.
        </p>
        <AcceptInviteButton token={token} />
      </AuthShell>
    );
  }

  // Signed in on some other account.
  if (signedInEmail) {
    return (
      <AuthShell
        role="faculty"
        title="Different account"
        subtitle={`This invitation is for ${invite.email}.`}
      >
        <div className="rounded-2xl border border-gold-200 bg-gold-50 p-5 text-sm leading-relaxed text-ink-soft">
          You&apos;re signed in as <span className="font-semibold text-ink">{user?.email}</span>.
          Sign out, then open this link again and sign in with{" "}
          <span className="font-semibold text-ink">{invite.email}</span>.
        </div>
        <form action="/auth/signout" method="post" className="mt-5">
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center rounded-full border border-navy-200 bg-white px-7 py-3 text-sm font-semibold text-navy-800 hover:bg-navy-50"
          >
            Sign out
          </button>
        </form>
      </AuthShell>
    );
  }

  // The invited email already has an account: sign in, then come back here.
  if (invite.has_account) {
    return (
      <AuthShell
        role="faculty"
        title="Sign in to accept"
        subtitle={`${invite.email} already has a Wellthyfy account.`}
      >
        <p className="text-sm leading-relaxed text-ink-soft">
          Your application has been approved. Sign in with your existing password and you&apos;ll
          come straight back here to accept the invitation. Forgot it?{" "}
          <Link href="/forgot-password" className={linkClass}>
            Reset your password
          </Link>
          .
        </p>
        <Link
          href={`/faculty?next=${encodeURIComponent(joinPath)}`}
          className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-well-700 px-7 py-3.5 text-base font-semibold text-white hover:bg-well-800"
        >
          Sign in to accept
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      role="faculty"
      title="Create your faculty account"
      subtitle="You have been approved. Set a password to get started."
      footer={
        <p>
          Already have a Wellthyfy account on this email?{" "}
          <Link href={`/faculty?next=${encodeURIComponent(joinPath)}`} className={linkClass}>
            Sign in to accept
          </Link>
        </p>
      }
    >
      <FacultyJoinForm token={token} email={invite.email} fullName={invite.full_name} />
    </AuthShell>
  );
}
