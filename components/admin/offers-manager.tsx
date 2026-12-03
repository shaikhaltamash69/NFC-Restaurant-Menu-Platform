"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Percent, Plus, Trash2 } from "lucide-react";
import {
  deleteOfferAction,
  saveOfferAction,
  toggleOfferAction,
} from "@/app/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ModalDialog } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { formatOfferBadge, isOfferActiveAt } from "@/lib/pricing";
import type {
  Category,
  DiscountType,
  MenuItem,
  Offer,
  OfferScope,
  UserRole,
} from "@/types/database";

function toLocalDatetimeInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function OffersManager({
  effectiveRole,
  initialOffers,
  categories,
  items,
}: {
  effectiveRole: UserRole;
  initialOffers: Offer[];
  categories: Category[];
  items: MenuItem[];
}) {
  const router = useRouter();
  const isStaffOnly = effectiveRole === "staff";

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Offer | null>(null);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [discountType, setDiscountType] = React.useState<DiscountType>("percent");
  const [discountValue, setDiscountValue] = React.useState("20");
  const [scope, setScope] = React.useState<OfferScope>("all");
  const [targetCatIds, setTargetCatIds] = React.useState<string[]>([]);
  const [targetItemIds, setTargetItemIds] = React.useState<string[]>([]);
  const [startsAt, setStartsAt] = React.useState(() => toLocalDatetimeInput());
  const [endsAt, setEndsAt] = React.useState(() =>
    toLocalDatetimeInput(new Date(Date.now() + 7 * 86_400_000).toISOString())
  );
  const [isActive, setIsActive] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function openNew() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setDiscountType("percent");
    setDiscountValue("20");
    setScope("all");
    setTargetCatIds([]);
    setTargetItemIds([]);
    setStartsAt(toLocalDatetimeInput());
    setEndsAt(
      toLocalDatetimeInput(new Date(Date.now() + 7 * 86_400_000).toISOString())
    );
    setIsActive(true);
    setModalOpen(true);
  }

  function openEdit(offer: Offer) {
    setEditing(offer);
    setTitle(offer.title);
    setDescription(offer.description ?? "");
    setDiscountType(offer.discount_type);
    setDiscountValue(String(offer.discount_value));
    setScope(offer.scope);
    setTargetCatIds(
      (offer.targets ?? [])
        .map((t) => t.category_id)
        .filter((x): x is string => Boolean(x))
    );
    setTargetItemIds(
      (offer.targets ?? [])
        .map((t) => t.item_id)
        .filter((x): x is string => Boolean(x))
    );
    setStartsAt(toLocalDatetimeInput(offer.starts_at));
    setEndsAt(toLocalDatetimeInput(offer.ends_at));
    setIsActive(offer.is_active);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await saveOfferAction({
        id: editing?.id,
        title,
        description,
        discountType,
        discountValue: Number(discountValue),
        scope,
        targetIds: scope === "category" ? targetCatIds : targetItemIds,
        startsAt,
        endsAt,
        isActive,
      });
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save offer");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(offer: Offer) {
    await toggleOfferAction(offer.id, !offer.is_active);
    router.refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this offer?")) return;
    await deleteOfferAction(id);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Offers &amp; Discounts</h1>
          <p className="text-sm text-zinc-500">
            Discounts compute dynamically on render without altering your base INR prices.
          </p>
        </div>
        {!isStaffOnly && (
          <Button size="sm" onClick={openNew}>
            <Plus className="h-4 w-4" />
            Create Offer
          </Button>
        )}
      </div>

      {isStaffOnly && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-900 dark:text-amber-200">
          Staff accounts have read-only access to offers. Ask an owner to create or edit discounts.
        </div>
      )}

      {initialOffers.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <Percent className="h-9 w-9 mx-auto text-zinc-300" />
            <p className="font-semibold">No offers yet</p>
            <p className="text-sm text-zinc-500">
              Launch happy hours or category discounts (e.g. 20% off Starters till 6 PM).
            </p>
            {!isStaffOnly && (
              <Button onClick={openNew}>
                <Plus className="h-4 w-4" /> Create First Offer
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {initialOffers.map((offer) => {
            const liveNow = isOfferActiveAt(offer);
            return (
              <Card key={offer.id}>
                <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="accent">{formatOfferBadge(offer)}</Badge>
                      <h2 className="font-bold text-base">{offer.title}</h2>
                      <Badge variant={liveNow ? "success" : "default"}>
                        {liveNow ? "Live Now" : offer.is_active ? "Scheduled/Expired" : "Paused"}
                      </Badge>
                    </div>
                    {offer.description && (
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        {offer.description}
                      </p>
                    )}
                    <p className="text-xs text-zinc-500">
                      Scope: <strong className="capitalize">{offer.scope}</strong> •{" "}
                      {new Date(offer.starts_at).toLocaleString("en-IN")} →{" "}
                      {new Date(offer.ends_at).toLocaleString("en-IN")}
                    </p>
                  </div>

                  {!isStaffOnly && (
                    <div className="flex items-center gap-3 shrink-0">
                      <Switch
                        checked={offer.is_active}
                        onCheckedChange={() => handleToggle(offer)}
                        aria-label={`Toggle ${offer.title}`}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEdit(offer)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleDelete(offer.id)}
                        aria-label="Delete offer"
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Offer" : "Create Discount Offer"}
        variant="sheet"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <p className="text-sm text-red-600 bg-red-50 p-2.5 rounded-lg">{error}</p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="offer-title">Offer Title</Label>
            <Input
              id="offer-title"
              required
              placeholder="e.g. 20% Off All Pizzas till 6 PM"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="offer-desc">Subtitle / Details (optional)</Label>
            <Textarea
              id="offer-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="offer-type">Discount Type</Label>
              <Select
                id="offer-type"
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as DiscountType)}
              >
                <option value="percent">Percentage (%)</option>
                <option value="flat">Flat Amount (₹ INR)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-val">Value</Label>
              <Input
                id="offer-val"
                type="number"
                min="1"
                step="0.01"
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="offer-scope">Applies To</Label>
            <Select
              id="offer-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as OfferScope)}
            >
              <option value="all">Whole Menu</option>
              <option value="category">Specific Categories</option>
              <option value="items">Specific Dishes</option>
            </Select>
          </div>

          {scope === "category" && (
            <div className="space-y-1.5 max-h-40 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
              {categories.map((c) => {
                const checked = targetCatIds.includes(c.id);
                return (
                  <label key={c.id} className="flex items-center gap-2 py-1 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setTargetCatIds((prev) =>
                          e.target.checked
                            ? [...prev, c.id]
                            : prev.filter((id) => id !== c.id)
                        )
                      }
                    />
                    <span>{c.name}</span>
                  </label>
                );
              })}
            </div>
          )}

          {scope === "items" && (
            <div className="space-y-1.5 max-h-48 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
              {items.map((it) => {
                const checked = targetItemIds.includes(it.id);
                return (
                  <label key={it.id} className="flex items-center gap-2 py-1 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setTargetItemIds((prev) =>
                          e.target.checked
                            ? [...prev, it.id]
                            : prev.filter((id) => id !== it.id)
                        )
                      }
                    />
                    <span>{it.name}</span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="offer-start">Starts At</Label>
              <Input
                id="offer-start"
                type="datetime-local"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-end">Ends At</Label>
              <Input
                id="offer-end"
                type="datetime-local"
                required
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-zinc-50 dark:bg-zinc-800/60 px-3.5 py-2.5">
            <span className="text-sm font-medium">Offer Active</span>
            <Switch checked={isActive} onCheckedChange={setIsActive} />
          </div>

          <Button type="submit" className="w-full h-11" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Offer
          </Button>
        </form>
      </ModalDialog>
    </div>
  );
}
