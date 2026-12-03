"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Nfc,
  Percent,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import {
  clearDailySpecialAction,
  saveDailySpecialAction,
} from "@/app/actions/admin";
import { QrCodeCard } from "@/components/qr-code-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { DailySpecial, MenuItem, Restaurant } from "@/types/database";

interface AnalyticsSummary {
  tapsToday: number;
  tapsThisWeek: number;
  bySource: { nfc: number; qr: number; direct: number };
  dailyCounts: Array<{ label: string; count: number }>;
  peakHours: Array<{ hour: string; count: number }>;
}

export function AdminHomeClient({
  restaurant,
  items,
  currentSpecial,
  soldOutCount,
  activeOffersCount,
  analytics,
}: {
  restaurant: Restaurant;
  items: MenuItem[];
  currentSpecial: DailySpecial | null;
  soldOutCount: number;
  activeOffersCount: number;
  analytics: AnalyticsSummary;
}) {
  const [itemId, setItemId] = React.useState(currentSpecial?.item_id ?? "");
  const [title, setTitle] = React.useState(currentSpecial?.title ?? "");
  const [description, setDescription] = React.useState(
    currentSpecial?.description ?? ""
  );
  const [autoExpire, setAutoExpire] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);

  function handleSelectDish(id: string) {
    setItemId(id);
    const found = items.find((i) => i.id === id);
    if (found && !title) {
      setTitle(`Today's Special: ${found.name}`);
      setDescription(found.description ?? "");
    }
  }

  async function handleSaveSpecial(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      // Calculate expiry at end of day if autoExpire is true
      const expiresAt = autoExpire 
        ? new Date(new Date().setHours(23, 59, 59, 999)).toISOString()
        : null;
      
      await saveDailySpecialAction({
        itemId: itemId || null,
        title,
        description,
        expiresAt,
      });
      setMsg("Today's special updated live!");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed to save special");
    } finally {
      setSaving(false);
    }
  }

  async function handleClearSpecial() {
    if (!currentSpecial?.id) return;
    setSaving(true);
    try {
      await clearDailySpecialAction(currentSpecial.id);
      setItemId("");
      setTitle("");
      setDescription("");
      setMsg("Special cleared.");
    } finally {
      setSaving(false);
    }
  }

  const maxDaily = Math.max(1, ...analytics.dailyCounts.map((d) => d.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-zinc-500">
            Quick overview &amp; 30-second menu controls
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/menu">
            <Button size="sm">Manage Menu</Button>
          </Link>
          <a
            href={`/r/${restaurant.slug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button size="sm" variant="outline">
              <ExternalLink className="h-3.5 w-3.5" />
              Preview
            </Button>
          </a>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Taps Today</span>
              <Nfc className="h-4 w-4 text-[var(--primary)]" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold">
              {analytics.tapsToday}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Taps (7 Days)</span>
              <BarChart3 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold">
              {analytics.tapsThisWeek}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Sold-Out Items</span>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold">{soldOutCount}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Active Offers</span>
              <Percent className="h-4 w-4 text-blue-600" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold">
              {activeOffersCount}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Today's Special Quick Edit */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-[var(--primary)]" />
              Today&apos;s Special
            </CardTitle>
            {currentSpecial && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleClearSpecial}
                disabled={saving}
              >
                <Trash2 className="h-3.5 w-3.5 text-red-500" />
                Clear
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSpecial} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="special-dish">Link Menu Dish (optional)</Label>
                <Select
                  id="special-dish"
                  value={itemId}
                  onChange={(e) => handleSelectDish(e.target.value)}
                >
                  <option value="">Custom announcement</option>
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="special-title">Headline</Label>
                <Input
                  id="special-title"
                  required
                  placeholder="Chef's Special: Malai Paneer Tikka"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="special-desc">Short Note</Label>
                <Textarea
                  id="special-desc"
                  rows={2}
                  placeholder="Served hot off the charcoal grill until stocks last."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl bg-zinc-50 dark:bg-zinc-800/60 px-3.5 py-2.5">
                <div>
                  <p className="text-sm font-medium">Auto-expire tonight</p>
                  <p className="text-xs text-zinc-500">
                    Hides automatically at 11:59 PM
                  </p>
                </div>
                <Switch checked={autoExpire} onCheckedChange={setAutoExpire} />
              </div>

              {msg && (
                <p className="text-xs font-medium text-emerald-600 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {msg}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Publish Today&apos;s Special
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Analytics & Sources */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-[var(--primary)]" />
              7-Day Tap Analytics
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/70 p-2.5">
                <p className="text-xs text-zinc-500">NFC Taps</p>
                <p className="text-lg font-bold">{analytics.bySource.nfc}</p>
              </div>
              <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/70 p-2.5">
                <p className="text-xs text-zinc-500">QR Scans</p>
                <p className="text-lg font-bold">{analytics.bySource.qr}</p>
              </div>
              <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/70 p-2.5">
                <p className="text-xs text-zinc-500">Direct Links</p>
                <p className="text-lg font-bold">{analytics.bySource.direct}</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-zinc-500">
                Daily Views (Last 7 Days)
              </p>
              <div className="flex items-end gap-2 h-28 pt-2">
                {analytics.dailyCounts.map((day) => (
                  <div
                    key={day.label}
                    className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                  >
                    <span className="text-[10px] text-zinc-500">
                      {day.count}
                    </span>
                    <div
                      className="w-full rounded-t-md bg-[var(--primary)]/85 min-h-[4px] transition-all"
                      style={{
                        height: `${Math.max(6, (day.count / maxDaily) * 80)}%`,
                      }}
                    />
                    <span className="text-[10px] text-zinc-500 truncate">
                      {day.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {analytics.peakHours.length > 0 && (
              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <p className="text-xs font-medium text-zinc-500 mb-1.5">
                  Peak Dining Hours (IST)
                </p>
                <div className="flex flex-wrap gap-2">
                  {analytics.peakHours.map((ph) => (
                    <span
                      key={ph.hour}
                      className="rounded-full bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1 text-xs font-medium"
                    >
                      {ph.hour} ({ph.count})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* QR Fallback & NFC URLs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UtensilsCrossed className="h-4 w-4 text-[var(--primary)]" />
            NFC Link &amp; Printable QR Fallback
          </CardTitle>
        </CardHeader>
        <CardContent>
          <QrCodeCard slug={restaurant.slug} restaurantName={restaurant.name} />
        </CardContent>
      </Card>
    </div>
  );
}
