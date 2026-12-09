"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Nfc,
  Palette,
  Plus,
  Search,
  Cpu,
  Gauge,
  FileSearch,
  Store,
  UserCog,
} from "lucide-react";
import {
  createRestaurantAction,
  impersonateRestaurantAction,
  updateRestaurantStatusAction,
} from "@/app/actions/dev";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ModalDialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { slugify } from "@/lib/utils";
import type { Restaurant, RestaurantStatus } from "@/types/database";

export interface DevRestaurantRow extends Restaurant {
  tapCount7d: number;
  itemCount: number;
  draftCount: number;
}

type OwnerInvite = {
  id: string;
  slug: string;
  email: string;
  link: string;
  whatsappLink: string | null;
  mailtoLink: string;
};

export function DevRestaurantsClient({
  restaurants,
  totalTaps7d,
  totalActive,
}: {
  restaurants: DevRestaurantRow[];
  totalTaps7d: number;
  totalActive: number;
}) {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [ownerInvite, setOwnerInvite] = React.useState<OwnerInvite | null>(null);

  const [wizardOpen, setWizardOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [city, setCity] = React.useState("");
  const [cuisineText, setCuisineText] = React.useState("");
  const [ownerEmail, setOwnerEmail] = React.useState("");
  const [status, setStatus] = React.useState<RestaurantStatus>("draft");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [storageCheckRunning, setStorageCheckRunning] = React.useState(false);
  const [storageCheckResult, setStorageCheckResult] = React.useState<string | null>(null);
  const [aiCheckRunning, setAiCheckRunning] = React.useState(false);
  const [aiCheckResult, setAiCheckResult] = React.useState<string | null>(null);
  const [aiMatrixRunning, setAiMatrixRunning] = React.useState(false);

  async function runStorageCheck() {
    setStorageCheckRunning(true);
    setStorageCheckResult(null);
    try {
      const response = await fetch("/api/dev/storage-check", { method: "POST" });
      const result = await response.json();
      setStorageCheckResult(JSON.stringify({
        menuUploads: result.menuUploads,
        restaurantAssets: result.restaurantAssets,
        errorCode: result.errorCode,
        storageEnv: result.storageEnv,
      }, null, 2));
    } catch {
      setStorageCheckResult("Storage check request failed. Reload and try again.");
    } finally {
      setStorageCheckRunning(false);
    }
  }

  async function runAiCheck() {
    setAiCheckRunning(true);
    setAiCheckResult(null);
    try {
      const response = await fetch("/api/dev/ai-check", { cache: "no-store" });
      const result = await response.json();
      setAiCheckResult(JSON.stringify(result, null, 2));
    } catch {
      setAiCheckResult("AI check request failed. Reload and try again.");
    } finally {
      setAiCheckRunning(false);
    }
  }

  async function runAiCandidateMatrix() {
    setAiMatrixRunning(true);
    setAiCheckResult(null);
    try {
      const response = await fetch("/api/dev/ai-check", { method: "POST", cache: "no-store" });
      const result = await response.json();
      setAiCheckResult(JSON.stringify(result, null, 2));
    } catch {
      setAiCheckResult("AI candidate matrix request failed. Reload and try again.");
    } finally {
      setAiMatrixRunning(false);
    }
  }

  function handleNameChange(val: string) {
    setName(val);
    if (!slugTouched) {
      setSlug(slugify(val));
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await createRestaurantAction({
        name,
        slug,
        city,
        cuisineText,
        ownerEmail,
        status,
      });
      setWizardOpen(false);
      if ("inviteLink" in res && res.inviteLink && res.inviteEmail && res.mailtoLink) {
        setOwnerInvite({
          id: res.id,
          slug: res.slug,
          email: res.inviteEmail,
          link: res.inviteLink,
          whatsappLink: res.whatsappLink,
          mailtoLink: res.mailtoLink,
        });
        router.refresh();
        return;
      }
      router.push(`/dev/restaurants/${res.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create restaurant");
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusChange(id: string, nextStatus: RestaurantStatus) {
    await updateRestaurantStatusAction(id, nextStatus);
    router.refresh();
  }

  async function copyNfcUrl(r: DevRestaurantRow) {
    const url = `${window.location.origin}/r/${r.slug}?src=nfc`;
    await navigator.clipboard.writeText(url);
    setCopiedId(r.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  const q = search.trim().toLowerCase();
  const filtered = restaurants.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (
      q &&
      !r.name.toLowerCase().includes(q) &&
      !r.slug.toLowerCase().includes(q) &&
      !(r.city ?? "").toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Restaurants &amp; Onboarding
          </h1>
          <p className="text-sm text-zinc-500">
            Create tenants, digitize menus from photos/PDFs, and manage NFC slugs
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={runAiCheck} disabled={aiCheckRunning}>
            {aiCheckRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Cpu className="h-4 w-4" />}
            Run AI check
          </Button>
          <Button type="button" variant="outline" onClick={runAiCandidateMatrix} disabled={aiMatrixRunning}>
            {aiMatrixRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gauge className="h-4 w-4" />}
            Run candidate matrix
          </Button>
          <Button type="button" variant="outline" onClick={runStorageCheck} disabled={storageCheckRunning}>
            {storageCheckRunning && <Loader2 className="h-4 w-4 animate-spin" />}
            Run storage check
          </Button>
          <Button onClick={() => setWizardOpen(true)}>
            <Plus className="h-4 w-4" />
            New Restaurant Wizard
          </Button>
        </div>
      </div>
      {storageCheckResult && <pre role="status" className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-zinc-200 p-3 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">{storageCheckResult}</pre>}
      {aiCheckResult && <pre role="status" className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-zinc-200 p-3 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">{aiCheckResult}</pre>}

      {ownerInvite && (
        <section
          role="status"
          className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900 dark:bg-emerald-950/30"
        >
          <div>
            <h2 className="font-semibold text-emerald-950 dark:text-emerald-100">
              Owner invitation ready for {ownerInvite.email}
            </h2>
            <p className="text-sm text-emerald-900/80 dark:text-emerald-200">
              This one-time link expires in 48 hours. Copy or send it now.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              readOnly
              value={ownerInvite.link}
              aria-label="Owner invitation link"
              className="min-w-0 flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm text-zinc-900"
            />
            <Button type="button" onClick={() => navigator.clipboard.writeText(ownerInvite.link)}>
              <Copy className="h-4 w-4" /> Copy invite
            </Button>
            {ownerInvite.whatsappLink && <a
              href={ownerInvite.whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white"
            >
              Share on WhatsApp
            </a>}
            <a
              href={ownerInvite.mailtoLink}
              className="inline-flex items-center rounded-lg border border-emerald-400 px-4 py-2 text-sm font-medium text-emerald-950 dark:text-emerald-100"
            >
              Email invite
            </a>
            <Button type="button" variant="outline" onClick={() => router.push(`/dev/restaurants/${ownerInvite.id}`)}>
              Open digitization studio
            </Button>
            <button type="button" onClick={() => setOwnerInvite(null)} className="px-2 text-sm underline">
              Dismiss
            </button>
          </div>
        </section>
      )}

      {/* Global Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-zinc-500">Total Restaurants</p>
              <p className="text-2xl font-bold">{restaurants.length}</p>
            </div>
            <Store className="h-6 w-6 text-zinc-400" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-zinc-500">Active Menus</p>
              <p className="text-2xl font-bold">{totalActive}</p>
            </div>
            <Badge variant="success">Live</Badge>
          </CardContent>
        </Card>
        <Card className="col-span-2 lg:col-span-1">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-zinc-500">Global Taps (7 Days)</p>
              <p className="text-2xl font-bold">{totalTaps7d}</p>
            </div>
            <Nfc className="h-6 w-6 text-[var(--primary)]" />
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <Input
            placeholder="Search by restaurant name, slug, or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sm:w-44"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="suspended">Suspended</option>
        </Select>
      </div>

      {/* Restaurants Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-50 dark:bg-zinc-900/80 border-b border-zinc-200 dark:border-zinc-800 text-xs uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Restaurant</th>
                <th className="px-4 py-3">NFC Slug</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Menu</th>
                <th className="px-4 py-3">7d Taps</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-zinc-500">
                    No restaurants match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-semibold">{r.name}</p>
                      <p className="text-xs text-zinc-500">
                        {r.city || "India"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <code className="text-xs bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded">
                          /r/{r.slug}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyNfcUrl(r)}
                          title="Copy NFC URL"
                          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 cursor-pointer"
                        >
                          {copiedId === r.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-zinc-500" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Select
                        value={r.status}
                        onChange={(e) =>
                          handleStatusChange(r.id, e.target.value as RestaurantStatus)
                        }
                        className="h-8 text-xs w-28"
                      >
                        <option value="draft">Draft</option>
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                      </Select>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span className="font-medium">{r.itemCount}</span> items
                      {r.draftCount > 0 && (
                        <Badge variant="accent" className="ml-1.5">
                          {r.draftCount} drafts
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-semibold">{r.tapCount7d}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link href={`/dev/restaurants/${r.id}`}>
                          <Button size="sm" variant="default">
                            <FileSearch className="h-3.5 w-3.5" />
                            Digitize
                          </Button>
                        </Link>
                        <Link href={`/dev/restaurants/${r.id}/theme`}>
                          <Button size="sm" variant="outline" aria-label={`Theme Studio for ${r.name}`}>
                            <Palette className="h-3.5 w-3.5" />
                            Theme
                          </Button>
                        </Link>
                        <form
                          action={impersonateRestaurantAction.bind(null, r.id)}
                        >
                          <Button
                            type="submit"
                            size="sm"
                            variant="outline"
                            title="Open Admin Dashboard as this restaurant"
                          >
                            <UserCog className="h-3.5 w-3.5" />
                            Admin
                          </Button>
                        </form>
                        <a
                          href={`/r/${r.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button size="icon" variant="ghost" aria-label="View public menu">
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        </a>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create Restaurant Wizard */}
      <ModalDialog
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title="Onboard New Restaurant"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <p className="text-sm text-red-600 bg-red-50 p-2.5 rounded-lg">{error}</p>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="wiz-name">Restaurant Name</Label>
            <Input
              id="wiz-name"
              required
              placeholder="e.g. Spice Garden Bistro"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wiz-slug">Permanent NFC URL Slug</Label>
            <Input
              id="wiz-slug"
              required
              placeholder="spice-garden-bistro"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
            />
            <p className="text-xs text-zinc-500">
              NFC tag URL: <code>/r/{slug || "your-slug"}?src=nfc</code>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="wiz-city">City</Label>
              <Input
                id="wiz-city"
                placeholder="Mumbai"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wiz-status">Initial Status</Label>
              <Select
                id="wiz-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as RestaurantStatus)}
              >
                <option value="draft">Draft</option>
                <option value="active">Active</option>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wiz-cuisine">Cuisines (comma separated)</Label>
            <Input
              id="wiz-cuisine"
              placeholder="North Indian, Chinese, Tandoor"
              value={cuisineText}
              onChange={(e) => setCuisineText(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wiz-owner">Owner Email (must sign up at /login first)</Label>
            <Input
              id="wiz-owner"
              type="email"
              placeholder="owner@restaurant.in"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
            />
          </div>

          <Button type="submit" className="w-full h-11" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Create &amp; Open Digitization Studio
          </Button>
        </form>
      </ModalDialog>
    </div>
  );
}
