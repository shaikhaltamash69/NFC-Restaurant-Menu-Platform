import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/auth/auth-layout";
import { signOutAction } from "@/app/actions/auth";
import { SITE_CONFIG } from "@/lib/site-config";
import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";

export const instant = false;

export default async function PendingPage({ searchParams }: { searchParams: Promise<{ verify?: string }> }) {
  const { verify } = await searchParams;
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/login");
  const result = await getDb().query(
    `SELECT p.role, EXISTS (SELECT 1 FROM public.restaurant_members rm WHERE rm.user_id = p.id) AS has_membership
     FROM public.profiles p WHERE p.id = $1`, [session.user.id],
  );
  const profile = result.rows[0];
  const needsRestaurant = !!profile && ["owner", "staff"].includes(String(profile.role)) && !profile.has_membership;
  const title = needsRestaurant ? "Your account needs a restaurant assignment" : "Your request is waiting for review";
  const detail = verify === "1"
    ? "Verify your email address, then sign in again to finish accepting your invitation."
    : needsRestaurant
      ? "Your account exists, but it is not linked to a restaurant yet. Our team can connect it for you."
      : "Your account does not have access yet. Our team will review your request and contact you.";
  const contactText = `Hi! I need help with TapMenu access. My signed-in email is ${session.user.email ?? "not available"}.`;
  const contactUrl = `${SITE_CONFIG.contact.whatsapp.link}?text=${encodeURIComponent(contactText)}`;

  return <AuthLayout>
    <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" aria-hidden="true">…</div>
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">{title}</h1>
      <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">{detail}</p>
      <p className="break-all text-sm text-zinc-500 dark:text-zinc-400">Signed in as <strong>{session.user.email ?? "Unknown email"}</strong></p>
      <a href={contactUrl} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-xl bg-green-600 px-5 py-2.5 font-medium text-white hover:bg-green-700">Contact us on WhatsApp</a>
      <form action={signOutAction}><button type="submit" className="block w-full rounded-xl border border-zinc-300 px-5 py-2.5 font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800">Sign out</button></form>
      <Link href="/request-access" className="block text-sm text-zinc-600 underline dark:text-zinc-300">Request access for a restaurant</Link>
    </section>
  </AuthLayout>;
}
