"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { KeyRound, Mail, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

type AuthMode = "password" | "magic";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";

  const [mode, setMode] = React.useState<AuthMode>("password");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [name, setName] = React.useState("");
  const [isSignUp, setIsSignUp] = React.useState(false);

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  async function handlePasswordAuth(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (isSignUp) {
        const result = await authClient.signUp.email({
          email,
          password,
          name: name || email.split("@")[0],
        });

        if (result.error) {
          throw new Error(result.error.message || "Failed to sign up");
        }

        setSuccess("Account created! Please check your email to verify your account.");
        setIsSignUp(false);
        setPassword("");
        setName("");
      } else {
        const result = await authClient.signIn.email({
          email,
          password,
        });

        if (result.error) {
          throw new Error(result.error.message || "Failed to sign in");
        }

        // Check user role and redirect
        const session = await authClient.getSession();
        if (session.data?.user) {
          // Fetch user profile to determine role
          const response = await fetch(`/api/profile?userId=${session.data.user.id}`);
          if (response.ok) {
            const profile = await response.json();
            if (profile.role === "developer" && !searchParams.get("next")) {
              router.push("/dev");
            } else {
              router.push(nextPath);
            }
          } else {
            router.push(nextPath);
          }
        }
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await authClient.signIn.magicLink({
        email,
        callbackURL: `${window.location.origin}${nextPath}`,
      });

      if (result.error) {
        throw new Error(result.error.message || "Failed to send magic link");
      }

      setSuccess("Magic link sent! Check your inbox and click the link to sign in.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send magic link");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md shadow-lg">
      <CardHeader className="space-y-2 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] font-bold text-lg">
          TM
        </div>
        <CardTitle className="text-2xl">
          {isSignUp ? "Create Account" : "Sign in to TapMenu"}
        </CardTitle>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Restaurant owners, staff & internal onboarding team
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {error && (
          <div className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-800 p-3.5 text-sm text-red-900 dark:text-red-200 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="rounded-xl border border-green-300 bg-green-50 dark:bg-green-950/40 dark:border-green-800 p-3.5 text-sm text-green-900 dark:text-green-200 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1">
          <button
            type="button"
            onClick={() => setMode("password")}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              mode === "password"
                ? "bg-white dark:bg-zinc-900 shadow-sm"
                : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
            }`}
          >
            <KeyRound className="inline h-4 w-4 mr-1.5" />
            Password
          </button>
          <button
            type="button"
            onClick={() => setMode("magic")}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              mode === "magic"
                ? "bg-white dark:bg-zinc-900 shadow-sm"
                : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
            }`}
          >
            <Mail className="inline h-4 w-4 mr-1.5" />
            Magic Link
          </button>
        </div>

        {mode === "password" && (
          <form onSubmit={handlePasswordAuth} className="space-y-4">
            {isSignUp && (
              <div className="space-y-1.5">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={loading}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
                minLength={8}
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isSignUp ? "Creating account..." : "Signing in..."}
                </>
              ) : (
                <>{isSignUp ? "Create Account" : "Sign In"}</>
              )}
            </Button>

            <div className="text-center text-sm">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setError(null);
                  setSuccess(null);
                }}
                className="text-[var(--primary)] hover:underline"
              >
                {isSignUp
                  ? "Already have an account? Sign in"
                  : "Don't have an account? Sign up"}
              </button>
            </div>
          </form>
        )}

        {mode === "magic" && (
          <form onSubmit={handleMagicLink} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="magic-email">Email</Label>
              <Input
                id="magic-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                We'll email you a secure link to sign in instantly.
              </p>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending link...
                </>
              ) : (
                <>
                  <Mail className="mr-2 h-4 w-4" />
                  Send Magic Link
                </>
              )}
            </Button>
          </form>
        )}

        <div className="border-t border-zinc-200 dark:border-zinc-700 pt-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
          <Link href="/r/bombay-spice-house" className="hover:underline">
            View demo menu
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
