import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { signOutAction } from "@/app/actions/auth";

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4 bg-zinc-50 dark:bg-zinc-950">
      <Card className="w-full max-w-md text-center">
        <CardHeader className="space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl">Access Restricted</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Your account does not have permission to view this area or is not
            yet linked to a restaurant.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Link href="/">
              <Button variant="outline" className="w-full sm:w-auto">
                Go Home
              </Button>
            </Link>
            <form action={signOutAction}>
              <Button type="submit" variant="secondary" className="w-full sm:w-auto">
                Switch Account
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
