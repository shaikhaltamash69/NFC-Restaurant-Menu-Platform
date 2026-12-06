"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { authClient } from "@/lib/auth/client";
import { prepareInviteSignup } from "./actions";

export function InviteSignupForm({ token, requireVerifiedEmail }: { token: string; requireVerifiedEmail: boolean }) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [name, setName] = React.useState("");
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    prepareInviteSignup(token).then((result) => {
      if (!active) return;
      if (result.ok) setEmail(result.email);
      else setError(result.error);
    });
    return () => { active = false; };
  }, [token]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const invite = await prepareInviteSignup(token);
      if (!invite.ok) throw new Error(invite.error);
      if (email !== invite.email) throw new Error("The invitation email could not be verified.");
      const result = await authClient.signUp.email({ email: invite.email, password, name, callbackURL: "/admin" });
      if (result.error) throw new Error(result.error.message || "Unable to create account.");
      const session = await authClient.getSession();
      if (requireVerifiedEmail && (!session.data?.user || !session.data.user.emailVerified)) {
        setSuccess("Account created. Verify your email, then sign in to finish accepting this invitation.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full border-zinc-200 shadow-xl dark:border-zinc-800">
      <CardHeader className="space-y-2 text-center"><CardTitle className="text-2xl font-bold">Accept your invitation</CardTitle><p className="text-sm text-zinc-500">Create your TapMenu account using the invited email.</p></CardHeader>
      <CardContent>
        {error && <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
        {success && <p role="status" className="mb-4 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{success}</p>}
        {email && <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="invited-email">Invited email</Label><Input id="invited-email" type="email" value={email} readOnly required /></div>
          <div className="space-y-1.5"><Label htmlFor="name">Your name</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></div>
          <div className="space-y-1.5"><Label htmlFor="password">Password</Label><Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required /></div>
          <Button type="submit" className="w-full" disabled={loading}>{loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating account...</> : "Create account"}</Button>
        </form>}
      </CardContent>
    </Card>
  );
}
