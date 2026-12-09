"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit2,
  Eye,
  EyeOff,
  GripVertical,
  ImageOff,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  bulkItemsAction,
  deleteCategoryAction,
  reorderCategoriesAction,
  reorderItemsAction,
  removeRestaurantImageAction,
  saveCategoryAction,
  saveItemAction,
  toggleItemAvailabilityAction,
  updateItemPriceInlineAction,
} from "@/app/actions/admin";
import { DietBadge } from "@/components/menu/diet-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ModalDialog } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ImageUploadError, uploadRestaurantImage } from "@/lib/image-upload";
import { resolveAssetUrl } from "@/lib/asset-url";
import { addHalfFullVariantDrafts, hasIncompleteHalfFullVariants } from "@/lib/portion-pricing";
import { cn, formatINR } from "@/lib/utils";
import type { Category, DietType, MenuItem, UserRole } from "@/types/database";

const ALL_TAGS = ["bestseller", "chefs_special", "new"];
const ALL_ALLERGENS = ["dairy", "nuts", "gluten", "soy", "egg", "jain_friendly"];

export function MenuManager({
  restaurantId,
  effectiveRole,
  initialCategories,
  initialItems,
}: {
  restaurantId: string;
  effectiveRole: UserRole;
  initialCategories: Category[];
  initialItems: MenuItem[];
}) {
  const router = useRouter();
  const isStaffOnly = effectiveRole === "staff";

  const [categories, setCategories] = React.useState(initialCategories);
  const [items, setItems] = React.useState(initialItems);
  const [search, setSearch] = React.useState("");
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<string>("all");
  const [selectedItemIds, setSelectedItemIds] = React.useState<string[]>([]);
  const [bulkTargetCat, setBulkTargetCat] = React.useState<string>(
    initialCategories[0]?.id ?? ""
  );

  const [editingInlinePriceId, setEditingInlinePriceId] = React.useState<string | null>(null);
  const [inlinePriceValue, setInlinePriceValue] = React.useState<string>("");

  const [dragCategoryId, setDragCategoryId] = React.useState<string | null>(null);
  const [dragItemId, setDragItemId] = React.useState<string | null>(null);

  // Category Modal state
  const [catModalOpen, setCatModalOpen] = React.useState(false);
  const [editingCat, setEditingCat] = React.useState<Category | null>(null);
  const [catName, setCatName] = React.useState("");
  const [catNameHi, setCatNameHi] = React.useState("");
  const [catNameMr, setCatNameMr] = React.useState("");
  const [catVisible, setCatVisible] = React.useState(true);
  const [catFrom, setCatFrom] = React.useState("");
  const [catTo, setCatTo] = React.useState("");

  // Item Modal state
  const [itemModalOpen, setItemModalOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<MenuItem | null>(null);
  const [itemCatId, setItemCatId] = React.useState(initialCategories[0]?.id ?? "");
  const [itemName, setItemName] = React.useState("");
  const [itemNameHi, setItemNameHi] = React.useState("");
  const [itemNameMr, setItemNameMr] = React.useState("");
  const [itemDesc, setItemDesc] = React.useState("");
  const [itemDescHi, setItemDescHi] = React.useState("");
  const [itemPrice, setItemPrice] = React.useState("");
  const [itemImageUrl, setItemImageUrl] = React.useState<string | null>(null);
  const itemImagePreviewUrl = resolveAssetUrl(itemImageUrl);
  const [itemDiet, setItemDiet] = React.useState<DietType>("veg");
  const [itemSpice, setItemSpice] = React.useState<string>("1");
  const [itemTags, setItemTags] = React.useState<string[]>([]);
  const [itemAllergens, setItemAllergens] = React.useState<string[]>([]);
  const [itemAvailable, setItemAvailable] = React.useState(true);
  const [itemVisible, setItemVisible] = React.useState(true);
  const [itemStatus, setItemStatus] = React.useState<"draft" | "published">("published");
  const [itemVariants, setItemVariants] = React.useState<Array<{ label: string; price: string }>>([]);
  const [itemAddons, setItemAddons] = React.useState<Array<{ label: string; price: string }>>([]);

  const [busy, setBusy] = React.useState(false);
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [uploadErrorCode, setUploadErrorCode] = React.useState<string | null>(null);
  const [uploadErrorDetail, setUploadErrorDetail] = React.useState<string | null>(null);

  function openNewCategory() {
    setEditingCat(null);
    setCatName("");
    setCatNameHi("");
    setCatNameMr("");
    setCatVisible(true);
    setCatFrom("");
    setCatTo("");
    setCatModalOpen(true);
  }

  function openEditCategory(cat: Category) {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatNameHi(cat.name_i18n?.hi ?? "");
    setCatNameMr(cat.name_i18n?.mr ?? "");
    setCatVisible(cat.is_visible);
    setCatFrom(cat.available_from?.slice(0, 5) ?? "");
    setCatTo(cat.available_to?.slice(0, 5) ?? "");
    setCatModalOpen(true);
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await saveCategoryAction({
        id: editingCat?.id,
        name: catName,
        nameHi: catNameHi,
        nameMr: catNameMr,
        isVisible: catVisible,
        availableFrom: catFrom || null,
        availableTo: catTo || null,
      });
      setCatModalOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save category");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    if (!confirm("Delete this category and hide its dishes?")) return;
    setBusy(true);
    try {
      await deleteCategoryAction(id);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function moveCategory(index: number, delta: -1 | 1) {
    const next = [...categories];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setCategories(next);
    await reorderCategoriesAction(next.map((c) => c.id));
    router.refresh();
  }

  async function handleDropCategory(targetId: string) {
    if (!dragCategoryId || dragCategoryId === targetId) return;
    const next = [...categories];
    const fromIdx = next.findIndex((c) => c.id === dragCategoryId);
    const toIdx = next.findIndex((c) => c.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setCategories(next);
    setDragCategoryId(null);
    await reorderCategoriesAction(next.map((c) => c.id));
    router.refresh();
  }

  function openNewItem(defaultCategoryId?: string) {
    setEditingItem(null);
    setItemCatId(defaultCategoryId ?? categories[0]?.id ?? "");
    setItemName("");
    setItemNameHi("");
    setItemNameMr("");
    setItemDesc("");
    setItemDescHi("");
    setItemPrice("");
    setItemImageUrl(null);
    setItemDiet("veg");
    setItemSpice("1");
    setItemTags([]);
    setItemAllergens([]);
    setItemAvailable(true);
    setItemVisible(true);
    setItemStatus("published");
    setItemVariants([]);
    setItemAddons([]);
    setItemModalOpen(true);
  }

  function openEditItem(item: MenuItem) {
    setEditingItem(item);
    setItemCatId(item.category_id);
    setItemName(item.name);
    setItemNameHi(item.name_i18n?.hi ?? "");
    setItemNameMr(item.name_i18n?.mr ?? "");
    setItemDesc(item.description ?? "");
    setItemDescHi(item.description_i18n?.hi ?? "");
    setItemPrice(String(item.base_price));
    setItemImageUrl(item.image_url);
    setItemDiet(item.diet);
    setItemSpice(item.spice_level !== null ? String(item.spice_level) : "0");
    setItemTags(item.tags ?? []);
    setItemAllergens(item.allergens ?? []);
    setItemAvailable(item.is_available);
    setItemVisible(item.is_visible);
    setItemStatus(item.status);
    setItemVariants(
      (item.variants ?? []).map((v) => ({ label: v.label, price: String(v.price) }))
    );
    setItemAddons(
      (item.addons ?? []).map((a) => ({ label: a.label, price: String(a.price) }))
    );
    setItemModalOpen(true);
  }

  async function handleImageUpload(file: File) {
    setUploadingImage(true);
    setError(null);
    setUploadErrorCode(null);
    setUploadErrorDetail(null);
    try {
      const url = await uploadRestaurantImage(restaurantId, "items", file);
      setItemImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed");
      setUploadErrorCode(err instanceof ImageUploadError ? err.code : null);
      setUploadErrorDetail(err instanceof ImageUploadError ? err.detail ?? null : null);
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleRemoveItemImage() {
    setError(null);
    setUploadErrorCode(null);
    setBusy(true);
    try {
      await removeRestaurantImageAction({
        field: "dish",
        itemId: editingItem?.id,
        key: itemImageUrl ?? undefined,
      });
      setItemImageUrl(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove image.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (hasIncompleteHalfFullVariants(itemVariants)) {
        throw new Error("Enter both Half and Full prices, or remove the incomplete portion sizes.");
      }
      await saveItemAction({
        id: editingItem?.id,
        categoryId: itemCatId,
        name: itemName,
        nameHi: itemNameHi,
        nameMr: itemNameMr,
        description: itemDesc,
        descriptionHi: itemDescHi,
        basePrice: Number(itemPrice) || 0,
        imageUrl: itemImageUrl,
        diet: itemDiet,
        spiceLevel: Number(itemSpice),
        tags: itemTags,
        allergens: itemAllergens,
        isAvailable: itemAvailable,
        isVisible: itemVisible,
        status: itemStatus,
        variants: itemVariants
          .filter((v) => v.label.trim())
          .map((v) => ({ label: v.label, price: Number(v.price) || 0 })),
      });
      setItemModalOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save item");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleAvailability(item: MenuItem) {
    const nextVal = !item.is_available;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_available: nextVal } : i))
    );
    try {
      await toggleItemAvailabilityAction(item.id, nextVal);
      router.refresh();
    } catch {
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id ? { ...i, is_available: !nextVal } : i
        )
      );
    }
  }

  async function saveInlinePrice(itemId: string) {
    const val = Number(inlinePriceValue);
    if (Number.isNaN(val) || val < 0) return;
    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, base_price: val } : i))
    );
    setEditingInlinePriceId(null);
    await updateItemPriceInlineAction(itemId, val);
    router.refresh();
  }

  async function handleDropItem(categoryId: string, targetItemId: string) {
    if (!dragItemId || dragItemId === targetItemId) return;
    const catItems = items.filter((i) => i.category_id === categoryId);
    const fromIdx = catItems.findIndex((i) => i.id === dragItemId);
    const toIdx = catItems.findIndex((i) => i.id === targetItemId);
    if (fromIdx < 0 || toIdx < 0) return;

    const reordered = [...catItems];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    const otherItems = items.filter((i) => i.category_id !== categoryId);
    setItems([...otherItems, ...reordered]);
    setDragItemId(null);

    await reorderItemsAction(categoryId, reordered.map((i) => i.id));
    router.refresh();
  }

  async function runBulk(
    operation: "show" | "hide" | "delete" | "publish" | "move"
  ) {
    if (selectedItemIds.length === 0) return;
    if (operation === "delete" && !confirm(`Delete ${selectedItemIds.length} selected items?`)) {
      return;
    }
    setBusy(true);
    try {
      await bulkItemsAction({
        itemIds: selectedItemIds,
        action: operation === "show" ? "show" : operation === "hide" ? "hide" : operation === "delete" ? "delete" : "move",
        categoryId: bulkTargetCat || undefined,
      });
      setSelectedItemIds([]);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const filteredCategories = categories.filter(
    (c) => selectedCategoryId === "all" || c.id === selectedCategoryId
  );

  const q = search.trim().toLowerCase();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Menu Manager</h1>
          <p className="text-sm text-zinc-500">
            {isStaffOnly
              ? "Staff mode: tap switches to mark dishes available or sold out."
              : "Tap toggles to mark sold out, edit INR prices inline, or reorder."}
          </p>
        </div>
        {!isStaffOnly && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={openNewCategory}>
              <Plus className="h-4 w-4" />
              Category
            </Button>
            <Button
              size="sm"
              onClick={() => openNewItem()}
              disabled={categories.length === 0}
            >
              <Plus className="h-4 w-4" />
              Add Dish
            </Button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">
          {error}
          {uploadErrorCode && <p className="mt-1 text-xs text-red-600/80 dark:text-red-300/70">Code: {uploadErrorCode}</p>}
          {uploadErrorDetail && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{uploadErrorDetail}</p>}
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <Input
            placeholder="Filter dishes by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={selectedCategoryId}
          onChange={(e) => setSelectedCategoryId(e.target.value)}
          className="sm:w-56"
        >
          <option value="all">All Categories ({categories.length})</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      {/* Bulk Action Bar */}
      {!isStaffOnly && selectedItemIds.length > 0 && (
        <div className="sticky top-16 md:top-3 z-20 rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3 shadow-md flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold px-2">
            {selectedItemIds.length} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => runBulk("show")} disabled={busy}>
              <Eye className="h-3.5 w-3.5" /> Show
            </Button>
            <Button size="sm" variant="outline" onClick={() => runBulk("hide")} disabled={busy}>
              <EyeOff className="h-3.5 w-3.5" /> Hide
            </Button>
            <Button size="sm" variant="outline" onClick={() => runBulk("publish")} disabled={busy}>
              Publish
            </Button>
            <div className="flex items-center gap-1">
              <Select
                value={bulkTargetCat}
                onChange={(e) => setBulkTargetCat(e.target.value)}
                className="h-8 text-xs w-36"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Button size="sm" variant="secondary" onClick={() => runBulk("move")} disabled={busy}>
                Move
              </Button>
            </div>
            <Button size="sm" variant="destructive" onClick={() => runBulk("delete")} disabled={busy}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          </div>
        </div>
      )}

      {/* Categories & Items List */}
      {categories.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <p className="font-semibold">No categories yet</p>
            <p className="text-sm text-zinc-500">
              Create your first menu category (e.g. Starters, Mains, Drinks) to start adding dishes.
            </p>
            {!isStaffOnly && (
              <Button onClick={openNewCategory}>
                <Plus className="h-4 w-4" /> Create First Category
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {filteredCategories.map((cat, idx) => {
            const catItems = items.filter(
              (i) =>
                i.category_id === cat.id &&
                (!q || i.name.toLowerCase().includes(q))
            );

            return (
              <Card
                key={cat.id}
                draggable={!isStaffOnly}
                onDragStart={() => setDragCategoryId(cat.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropCategory(cat.id)}
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 rounded-t-2xl">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {!isStaffOnly && (
                      <GripVertical className="h-4 w-4 text-zinc-400 cursor-grab shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-bold text-base truncate">{cat.name}</h2>
                        {!cat.is_visible && <Badge variant="outline">Hidden</Badge>}
                        {cat.available_from && cat.available_to && (
                          <Badge variant="default">
                            {cat.available_from.slice(0, 5)}–{cat.available_to.slice(0, 5)}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  {!isStaffOnly && (
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Move category up"
                        disabled={idx === 0}
                        onClick={() => moveCategory(idx, -1)}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Move category down"
                        disabled={idx === categories.length - 1}
                        onClick={() => moveCategory(idx, 1)}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Edit category"
                        onClick={() => openEditCategory(cat)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Delete category"
                        onClick={() => handleDeleteCategory(cat.id)}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openNewItem(cat.id)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Dish
                      </Button>
                    </div>
                  )}
                </div>

                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {catItems.length === 0 ? (
                    <p className="p-4 text-sm text-zinc-400 text-center">
                      No dishes in this category
                    </p>
                  ) : (
                    catItems.map((item) => {
                      const checked = selectedItemIds.includes(item.id);
                      const imageUrl = resolveAssetUrl(item.image_url);
                      return (
                        <div
                          key={item.id}
                          draggable={!isStaffOnly}
                          onDragStart={(e) => {
                            e.stopPropagation();
                            setDragItemId(item.id);
                          }}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.stopPropagation();
                            handleDropItem(cat.id, item.id);
                          }}
                          className={cn(
                            "flex items-center justify-between gap-3 p-3.5 sm:px-4 transition",
                            !item.is_available && "bg-zinc-50/70 dark:bg-zinc-900/30"
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {!isStaffOnly && (
                              <input
                                type="checkbox"
                                checked={checked}
                                aria-label={`Select ${item.name}`}
                                onChange={(e) => {
                                  setSelectedItemIds((prev) =>
                                    e.target.checked
                                      ? [...prev, item.id]
                                      : prev.filter((id) => id !== item.id)
                                  );
                                }}
                                className="h-4 w-4 rounded accent-[var(--primary)] cursor-pointer shrink-0"
                              />
                            )}

                            {imageUrl && (
                              <div className="relative h-12 w-12 rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-800 shrink-0">
                                <Image
                                  src={imageUrl}
                                  alt={item.name}
                                  fill
                                  sizes="48px"
                                  className="object-cover"
                                />
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <DietBadge diet={item.diet} />
                                <span
                                  className={cn(
                                    "font-medium text-sm sm:text-base truncate",
                                    !item.is_available && "line-through text-zinc-400"
                                  )}
                                >
                                  {item.name}
                                </span>
                                {item.status === "draft" && (
                                  <Badge variant="accent">Draft</Badge>
                                )}
                                {!item.is_visible && (
                                  <Badge variant="outline">Hidden</Badge>
                                )}
                              </div>

                              {/* Inline Price Editor */}
                              <div className="mt-1 flex items-center gap-2">
                                {!isStaffOnly && editingInlinePriceId === item.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={inlinePriceValue}
                                      onChange={(e) => setInlinePriceValue(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") saveInlinePrice(item.id);
                                        if (e.key === "Escape") setEditingInlinePriceId(null);
                                      }}
                                      className="h-7 w-24 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 text-xs"
                                      autoFocus
                                    />
                                    <Button
                                      size="sm"
                                      className="h-7 min-h-7 px-2"
                                      onClick={() => saveInlinePrice(item.id)}
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isStaffOnly}
                                    onClick={() => {
                                      setEditingInlinePriceId(item.id);
                                      setInlinePriceValue(String(item.base_price));
                                    }}
                                    className={cn(
                                      "text-xs font-semibold text-zinc-700 dark:text-zinc-300",
                                      !isStaffOnly && "hover:underline cursor-pointer"
                                    )}
                                    title={isStaffOnly ? undefined : "Tap to edit price inline"}
                                  >
                                    {formatINR(item.base_price)}
                                    {(item.variants?.length ?? 0) > 0 && (
                                      <span className="font-normal text-zinc-400 ml-1">
                                        ({item.variants!.length} sizes)
                                      </span>
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <div className="flex flex-col items-end gap-0.5">
                              <Switch
                                checked={item.is_available}
                                onCheckedChange={() => handleToggleAvailability(item)}
                                aria-label={`Toggle availability for ${item.name}`}
                              />
                              <span className="text-[10px] font-medium text-zinc-500">
                                {item.is_available ? "Available" : "Sold out"}
                              </span>
                            </div>
                            {!isStaffOnly && (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Edit ${item.name}`}
                                onClick={() => openEditItem(item)}
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Category Modal */}
      <ModalDialog
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? "Edit Category" : "New Category"}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cat-name">Category Name (English)</Label>
            <Input
              id="cat-name"
              required
              placeholder="e.g. Starters"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cat-hi">Hindi (optional)</Label>
              <Input
                id="cat-hi"
                placeholder="शुरुआत"
                value={catNameHi}
                onChange={(e) => setCatNameHi(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-mr">Marathi (optional)</Label>
              <Input
                id="cat-mr"
                placeholder="स्टार्टर्स"
                value={catNameMr}
                onChange={(e) => setCatNameMr(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cat-from">Available From (optional)</Label>
              <Input
                id="cat-from"
                type="time"
                value={catFrom}
                onChange={(e) => setCatFrom(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-to">Available To (optional)</Label>
              <Input
                id="cat-to"
                type="time"
                value={catTo}
                onChange={(e) => setCatTo(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-zinc-50 dark:bg-zinc-800/60 px-3.5 py-2.5">
            <span className="text-sm font-medium">Visible to customers</span>
            <Switch checked={catVisible} onCheckedChange={setCatVisible} />
          </div>

          <Button type="submit" className="w-full" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Category
          </Button>
        </form>
      </ModalDialog>

      {/* Item Modal */}
      <ModalDialog
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? `Edit: ${editingItem.name}` : "Add New Dish"}
        variant="sheet"
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="item-cat">Category</Label>
              <Select
                id="item-cat"
                value={itemCatId}
                onChange={(e) => setItemCatId(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-diet">Dietary Type</Label>
              <Select
                id="item-diet"
                value={itemDiet}
                onChange={(e) => setItemDiet(e.target.value as DietType)}
              >
                <option value="veg">Veg</option>
                <option value="non_veg">Non-Veg</option>
                <option value="egg">Egg</option>
                <option value="vegan">Vegan</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="item-name">Dish Name</Label>
              <Input
                id="item-name"
                required
                placeholder="e.g. Paneer Tikka"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-price">Price (₹ INR)</Label>
              <Input
                id="item-price"
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="340"
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="item-hi">Hindi Name (optional)</Label>
              <Input
                id="item-hi"
                value={itemNameHi}
                onChange={(e) => setItemNameHi(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-mr">Marathi Name (optional)</Label>
              <Input
                id="item-mr"
                value={itemNameMr}
                onChange={(e) => setItemNameMr(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-desc">Description</Label>
            <Textarea
              id="item-desc"
              rows={2}
              placeholder="Marinated cottage cheese charred in clay tandoor..."
              value={itemDesc}
              onChange={(e) => setItemDesc(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-desc-hi">Hindi Description (optional)</Label>
            <Input
              id="item-desc-hi"
              value={itemDescHi}
              onChange={(e) => setItemDescHi(e.target.value)}
            />
          </div>

          {/* Photo upload with camera capture */}
          <div className="space-y-1.5">
            <Label>Dish Photo (compressed to WebP automatically)</Label>
            <div className="flex items-center gap-3">
              {itemImageUrl && itemImagePreviewUrl ? (
                <div className="relative h-16 w-16 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shrink-0">
                  <Image
                    src={itemImagePreviewUrl}
                    alt="Dish preview"
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </div>
              ) : itemImageUrl ? <div className="grid h-16 w-16 place-items-center rounded-xl border text-zinc-400" title="Image preview unavailable"><ImageOff className="h-5 w-5" aria-hidden="true" /></div> : null}
              <label className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 px-4 py-3 text-sm font-medium cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                {uploadingImage ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ImagePlus className="h-4 w-4" />
                )}
                <span>{uploadingImage ? "Compressing & uploading..." : "Upload / Take Photo"}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  disabled={uploadingImage || isStaffOnly}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.currentTarget.value = "";
                    setError(null);
                    if (f) handleImageUpload(f);
                  }}
                />
              </label>
              {itemImageUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy || uploadingImage}
                  onClick={handleRemoveItemImage}
                >
                  Remove image
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="item-spice">Spice Level</Label>
              <Select
                id="item-spice"
                value={itemSpice}
                onChange={(e) => setItemSpice(e.target.value)}
              >
                <option value="0">Not Spicy</option>
                <option value="1">Mild (1)</option>
                <option value="2">Medium (2)</option>
                <option value="3">Hot (3)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-status">Publish Status</Label>
              <Select
                id="item-status"
                value={itemStatus}
                onChange={(e) => setItemStatus(e.target.value as "draft" | "published")}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </Select>
            </div>
          </div>

          {/* Tags & Allergens */}
          <div className="space-y-1.5">
            <Label>Tags</Label>
            <div className="flex flex-wrap gap-2">
              {ALL_TAGS.map((tag) => {
                const active = itemTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setItemTags((prev) =>
                        active ? prev.filter((t) => t !== tag) : [...prev, tag]
                      )
                    }
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium border cursor-pointer",
                      active
                        ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                        : "border-zinc-200 dark:border-zinc-700"
                    )}
                  >
                    {tag.replace("_", " ")}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Allergens / Dietary Info</Label>
            <div className="flex flex-wrap gap-2">
              {ALL_ALLERGENS.map((al) => {
                const active = itemAllergens.includes(al);
                return (
                  <button
                    key={al}
                    type="button"
                    onClick={() =>
                      setItemAllergens((prev) =>
                        active ? prev.filter((a) => a !== al) : [...prev, al]
                      )
                    }
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium border cursor-pointer",
                      active
                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "border-zinc-200 dark:border-zinc-700"
                    )}
                  >
                    {al.replace("_", " ")}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Variants */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Portion sizes (optional)</Label>
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setItemVariants((prev) => addHalfFullVariantDrafts(prev, itemPrice))}>
                  Add Half / Full
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setItemVariants((prev) => [...prev, { label: "", price: "" }])}>
                  <Plus className="h-3.5 w-3.5" /> Add another size
                </Button>
              </div>
            </div>
            <p className="text-xs text-zinc-500">Add Half / Full only when both portions are available. Customers can choose a size when they open the dish.</p>
            {itemVariants.map((v, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  placeholder="Size name"
                  aria-label={`Portion size name ${i + 1}`}
                  value={v.label}
                  onChange={(e) => {
                    const next = [...itemVariants];
                    next[i].label = e.target.value;
                    setItemVariants(next);
                  }}
                />
                <Input
                  type="number"
                  placeholder="Price"
                  aria-label={`Portion size price ${i + 1}`}
                  min="0"
                  step="0.01"
                  value={v.price}
                  onChange={(e) => {
                    const next = [...itemVariants];
                    next[i].price = e.target.value;
                    setItemVariants(next);
                  }}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() =>
                    setItemVariants((prev) => prev.filter((_, idx) => idx !== i))
                  }
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            ))}
          </div>

          {/* Add-ons */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Optional Add-ons</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setItemAddons((prev) => [...prev, { label: "", price: "" }])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add-on
              </Button>
            </div>
            {itemAddons.map((a, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  placeholder="Extra Butter Naan"
                  value={a.label}
                  onChange={(e) => {
                    const next = [...itemAddons];
                    next[i].label = e.target.value;
                    setItemAddons(next);
                  }}
                />
                <Input
                  type="number"
                  placeholder="75"
                  value={a.price}
                  onChange={(e) => {
                    const next = [...itemAddons];
                    next[i].price = e.target.value;
                    setItemAddons(next);
                  }}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() =>
                    setItemAddons((prev) => prev.filter((_, idx) => idx !== i))
                  }
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center justify-between rounded-xl bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2">
              <span className="text-sm">Available</span>
              <Switch checked={itemAvailable} onCheckedChange={setItemAvailable} />
            </div>
            <div className="flex items-center justify-between rounded-xl bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2">
              <span className="text-sm">Visible</span>
              <Switch checked={itemVisible} onCheckedChange={setItemVisible} />
            </div>
          </div>

          <Button type="submit" className="w-full h-11" disabled={busy || uploadingImage}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Dish &amp; Publish Live
          </Button>
        </form>
      </ModalDialog>
    </div>
  );
}
