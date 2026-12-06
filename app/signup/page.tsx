import { Suspense } from "react";
import { getDb } from "@/lib/db";
import { hashInviteToken, isInviteCredentialValid } from "@/lib/invite-security";
import { AuthLayout } from "@/components/auth/auth-layout";
import { SITE_CONFIG } from "@/lib/site-config";
import { InviteSignupForm } from "./invite-signup-form";
import { safeErrorCode } from "@/lib/safe-error";

async function InvitePageContent({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const { invite: token } = await searchParams;
  let valid = false;
  if (token && /^[a-f0-9]{64}$/i.test(token)) {
    try {
      const result = await getDb().query(
        `SELECT email, token_hash, expires_at, used_at FROM public.invites WHERE token_hash = $1 LIMIT 1`,
        [hashInviteToken(token)]
      );
      valid = isInviteCredentialValid(result.rows[0], token);
    } catch (error) {
      console.error("[signup] invite page validation failed", { code: safeErrorCode(error) });
      valid = false;
    }
  }

  return valid && token ? <InviteSignupForm token={token} requireVerifiedEmail={process.env.REQUIRE_VERIFIED_EMAIL === "true"} /> : <div className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Invitation unavailable</h2>
      <p className="text-sm text-zinc-600 dark:text-zinc-300">This invitation is invalid, expired, or has already been used. Contact us if you need a new invitation.</p>
      <a href={`${SITE_CONFIG.contact.whatsapp.link}?text=${encodeURIComponent("Hi! My TapMenu invitation link is unavailable. Could you help me get a new one?")}`} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-xl bg-green-600 px-5 py-2.5 font-medium text-white hover:bg-green-700">Contact us on WhatsApp</a>
    </div>;
}

export default function SignupPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  return <AuthLayout><Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />}><InvitePageContent searchParams={searchParams} /></Suspense></AuthLayout>;
}
