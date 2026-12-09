"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Plus,
  Rocket,
  FileSearch,
  Trash2,
  Upload,
  UserCog,
} from "lucide-react";
import {
  impersonateRestaurantAction,
  importMenuDraftsAction,
  publishDraftItemsAction,
  updateRestaurantSlugAction,
} from "@/app/actions/dev";
import { QrCodeCard } from "@/components/qr-code-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { parseMenuCsv, type ExtractedMenu } from "@/lib/menu-schema";
import { compressImage } from "@/lib/client-image";
import { cn } from "@/lib/utils";
import type { DietType, MenuItem, MenuUpload, Restaurant } from "@/types/database";

function formatAttemptDiagnostic(attempts?: Array<{ provider: string; attempt: number; outcome: string; latencyMs?: number }>) {
  return attempts?.length
    ? attempts.map(({ provider, attempt, outcome, latencyMs }) => `${provider}#${attempt} ${outcome}${typeof latencyMs === "number" ? ` ${latencyMs}ms` : ""}`).join(", ")
    : null;
}

export function DigitizationStudio({
  restaurant,
  existingItems,
  recentUploads,
  draftCount,
}: {
  restaurant: Restaurant;
  existingItems: MenuItem[];
  recentUploads: MenuUpload[];
  draftCount: number;
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<"ai" | "csv" | "nfc">("ai");

  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [previewMime, setPreviewMime] = React.useState<string>("image/jpeg");
  const [uploadId, setUploadId] = React.useState<string | null>(null);
  const [extracted, setExtracted] = React.useState<ExtractedMenu | null>(null);
  const [extractionSources, setExtractionSources] = React.useState<Array<{ provider: string; attempt: number }>>([]);

  const [csvText, setCsvText] = React.useState(
    `category,name,description,price,diet\nStarters,"Crispy Corn","Tossed with pepper & herbs",220,veg\nMains,"Butter Chicken","Smoked tandoori chicken in makhani",440,non_veg`
  );

  const [slugInput, setSlugInput] = React.useState(restaurant.slug);
  const [extracting, setExtracting] = React.useState(false);
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const extractionController = React.useRef<AbortController | null>(null);
  const [benchmarkingUploadId, setBenchmarkingUploadId] = React.useState<string | null>(null);
  const [benchmarkResult, setBenchmarkResult] = React.useState<{ uploadId: string; text: string } | null>(null);
  const [importing, setImporting] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [errorCode, setErrorCode] = React.useState<string | null>(null);
  const [errorDetail, setErrorDetail] = React.useState<string | null>(null);
  const [attemptDiagnostic, setAttemptDiagnostic] = React.useState<string | null>(null);

  const existingNames = React.useMemo(
    () => new Set(existingItems.map((i) => i.name.trim().toLowerCase())),
    [existingItems]
  );

  React.useEffect(() => {
    if (!extracting) return;
    const timer = window.setInterval(() => setElapsedSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [extracting]);

  async function benchmarkUpload(uploadId: string) {
    setBenchmarkingUploadId(uploadId);
    setBenchmarkResult(null);
    try {
      const response = await fetch("/api/dev/benchmark-upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ restaurantId: restaurant.id, uploadId }),
      });
      const result = await response.json() as { error?: string; benchmarks?: unknown[]; remainingThisHour?: number };
      if (!response.ok) throw new Error(result.error || "Benchmark failed");
      setBenchmarkResult({
        uploadId,
        text: JSON.stringify({ benchmarks: result.benchmarks, remainingThisHour: result.remainingThisHour }, null, 2),
      });
    } catch (err) {
      setBenchmarkResult({ uploadId, text: err instanceof Error ? err.message : "Benchmark request failed" });
    } finally {
      setBenchmarkingUploadId(null);
    }
  }

  async function handleFileSelect(files: FileList | null) {
    if (!files || files.length === 0) return;
    const controller = new AbortController();
    extractionController.current = controller;
    setElapsedSeconds(0);
    setExtracting(true);
    setError(null);
    setErrorCode(null);
    setErrorDetail(null);
    setAttemptDiagnostic(null);
    setMessage(null);

    try {
      const mergedCategories: ExtractedMenu["categories"] = [];
      const sources: Array<{ provider: string; attempt: number }> = [];
      let lastSignedUrl: string | null = null;
      let lastUploadId: string | null = null;
      let lastMime = files[0].type;

      for (const file of Array.from(files)) {
        // Check PDF size before upload (can't compress PDFs)
        if (file.type === "application/pdf" && file.size > 4 * 1024 * 1024) {
          throw new Error("PDF exceeds 4MB limit. Try compressing it or extracting pages.");
        }
        
        // Compress images if needed
        const processedFile = file.type.startsWith("image/")
          ? await compressImage(file, { maxSide: 1600, quality: 0.8, type: "image/webp" })
          : file;
        
        const localObjUrl = URL.createObjectURL(processedFile);
        lastSignedUrl = localObjUrl;
        lastMime = processedFile.type;

        const formData = new FormData();
        formData.append("restaurantId", restaurant.id);
        formData.append("file", processedFile);

        const res = await fetch("/api/extract-menu", {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });
        let json: { code?: string; error?: string; detail?: string; signedUrl?: string; uploadId?: string; extracted?: ExtractedMenu; provider?: string; attempt?: number; attempts?: Array<{ provider: string; attempt: number; outcome: string }> };
        try {
          json = await res.json();
        } catch {
          const code = res.status === 413 ? "BODY_TOO_LARGE" : "EXTRACTION_RESPONSE_INVALID";
          setErrorCode(code);
          setErrorDetail(null);
          throw new Error(res.status === 413
            ? "Upload request is too large. Choose a smaller file."
            : "The extraction service returned an unreadable response.");
        }
        if (!res.ok) {
          setErrorCode(typeof json.code === "string" ? json.code : "EXTRACTION_FAILED");
          setErrorDetail(typeof json.detail === "string" ? json.detail : null);
          setAttemptDiagnostic(formatAttemptDiagnostic(json.attempts));
          throw new Error(typeof json.error === "string" ? json.error : "Extraction failed");
        }
        if (json.signedUrl) lastSignedUrl = json.signedUrl;
        if (json.uploadId) lastUploadId = json.uploadId;
        const menu = json.extracted as ExtractedMenu;
        mergedCategories.push(...menu.categories);
        if (json.provider) sources.push({ provider: json.provider, attempt: json.attempt ?? 0 });
      }

      setPreviewUrl(lastSignedUrl);
      setPreviewMime(lastMime);
      setUploadId(lastUploadId);
      setExtracted({ categories: mergedCategories });
      setExtractionSources(sources);
      setMessage(
        "Extraction complete! Review highlighted rows on the right before importing as drafts."
      );
      router.refresh();
    } catch (err) {
      if (controller.signal.aborted) {
        setErrorCode(null);
        setErrorDetail(null);
        setAttemptDiagnostic(null);
        setError("Extraction canceled. The upload can be retried from Recent Upload History if it was already saved.");
        router.refresh();
        return;
      }
      setErrorCode((current) => current ?? "EXTRACTION_FAILED");
      setError(err instanceof Error ? err.message : "Failed to extract menu");
    } finally {
      if (extractionController.current === controller) extractionController.current = null;
      setExtracting(false);
    }
  }

  function handleParseCsv() {
    setError(null);
    try {
      const parsed = parseMenuCsv(csvText);
      setExtracted(parsed);
      setMode("ai");
      setMessage("CSV parsed into review table. Verify and click Import as Drafts.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid CSV");
    }
  }

  function updateItemField(
    catIdx: number,
    itemIdx: number,
    patch: Partial<ExtractedMenu["categories"][number]["items"][number]>
  ) {
    if (!extracted) return;
    const next = structuredClone(extracted);
    next.categories[catIdx].items[itemIdx] = {
      ...next.categories[catIdx].items[itemIdx],
      ...patch,
    };
    setExtracted(next);
  }

  function deleteRow(catIdx: number, itemIdx: number) {
    if (!extracted) return;
    const next = structuredClone(extracted);
    next.categories[catIdx].items.splice(itemIdx, 1);
    next.categories = next.categories.filter((c) => c.items.length > 0);
    setExtracted(next);
  }

  function addRow(catIdx: number) {
    if (!extracted) return;
    const next = structuredClone(extracted);
    next.categories[catIdx].items.push({
      name: "New Dish",
      description: "",
      price: 0,
      diet: "veg",
      variants: [],
      confidence_notes: ["Added manually"],
    });
    setExtracted(next);
  }

  async function handleImportDrafts() {
    if (!extracted) return;
    setImporting(true);
    setError(null);
    setMessage(null);
    try {
      let res = await importMenuDraftsAction(restaurant.id, extracted);
      if ("confirmationRequired" in res && res.confirmationRequired) {
        const approved = window.confirm(
          `${res.zeroPriceCount} item(s) have no price. Import them as drafts for review? They will not be published until you confirm publishing.`
        );
        if (!approved) {
          setMessage(`Import cancelled. ${res.zeroPriceCount} unpriced item(s) remain in the review table.`);
          return;
        }
        res = await importMenuDraftsAction(restaurant.id, extracted, true);
      }
      if (!res.ok) throw new Error("Could not import the extracted menu.");
      setMessage(
        `Imported items as DRAFTS. Review or click "Publish Drafts & Go Live" when ready.`
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import drafts");
    } finally {
      setImporting(false);
    }
  }

  async function handlePublishAll() {
    setPublishing(true);
    setError(null);
    try {
      let res = await publishDraftItemsAction(restaurant.id);
      if ("confirmationRequired" in res && res.confirmationRequired) {
        const approved = window.confirm(
          `${res.zeroPriceCount} draft item(s) have a price of 0 or no price. Publish them anyway? Cancel to keep them as drafts.`
        );
        if (!approved) {
          setMessage(`Publish cancelled. ${res.zeroPriceCount} unpriced item(s) remain as drafts.`);
          return;
        }
        res = await publishDraftItemsAction(restaurant.id, true);
      }
      if (!res.ok) throw new Error("Could not publish the draft items.");
      setMessage("All draft items published & restaurant is now ACTIVE!");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish");
    } finally {
      setPublishing(false);
    }
  }

  async function handleSlugSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await updateRestaurantSlugAction(restaurant.id, slugInput);
      setSlugInput(res.slug);
      setMessage(`Slug updated to /r/${res.slug} (old slug redirect saved).`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update slug");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/dev"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Restaurants
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight">
              {restaurant.name}
            </h1>
            <Badge
              variant={restaurant.status === "active" ? "success" : "accent"}
            >
              {restaurant.status}
            </Badge>
            {draftCount > 0 && (
              <Badge variant="accent">{draftCount} unpublished drafts</Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form action={impersonateRestaurantAction.bind(null, restaurant.id)}>
            <Button type="submit" variant="outline" size="sm">
              <UserCog className="h-4 w-4" />
              Open Admin View
            </Button>
          </form>
          <Button
            size="sm"
            onClick={handlePublishAll}
            disabled={publishing}
          >
            {publishing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Rocket className="h-4 w-4" />
            )}
            Publish Drafts &amp; Go Live
          </Button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <Button
          size="sm"
          variant={mode === "ai" ? "default" : "outline"}
          onClick={() => setMode("ai")}
        >
          <FileSearch className="h-4 w-4" />
          AI Menu Photo/PDF Extraction
        </Button>
        <Button
          size="sm"
          variant={mode === "csv" ? "default" : "outline"}
          onClick={() => setMode("csv")}
        >
          <FileSpreadsheet className="h-4 w-4" />
          CSV Bulk Import
        </Button>
        <Button
          size="sm"
          variant={mode === "nfc" ? "default" : "outline"}
          onClick={() => setMode("nfc")}
        >
          NFC Tag &amp; Slug Settings
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">
          {error}
          {errorCode && <p className="mt-1 text-xs text-red-600/80 dark:text-red-300/70">Code: {errorCode}</p>}
          {errorDetail && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{errorDetail}</p>}
          {attemptDiagnostic && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Attempts: {attemptDiagnostic}</p>}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {extracted && extractionSources.length > 0 && (
        <p className="text-xs text-muted-foreground" role="status">
          Extracted with {extractionSources.map(({ provider, attempt }) => `${provider}${attempt ? ` (attempt ${attempt})` : " (cached)"}`).join(", ")}
        </p>
      )}

      {mode === "ai" && (
        <div className="space-y-5">
          {/* Upload Dropzone */}
          <Card>
            <CardContent className="p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h2 className="font-semibold text-base">
                  1. Upload Menu Photos or PDF Pages
                </h2>
                <p className="text-xs text-zinc-500">
                  Originals are saved privately in <code>menu-uploads</code>. AI
                  output is validated with Zod and never auto-published.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] text-white px-4 py-2.5 text-sm font-medium cursor-pointer hover:opacity-90 shrink-0">
                {extracting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>
                  {extracting ? "Extracting..." : "Upload & Extract"}
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  disabled={extracting}
                  onChange={(e) => handleFileSelect(e.target.files)}
                />
              </label>
              {extracting && (
                <Button type="button" variant="outline" onClick={() => extractionController.current?.abort()}>
                  Cancel
                </Button>
              )}
            </CardContent>
          </Card>
          {extracting && (
            <p role="status" className="text-xs text-muted-foreground">
              {elapsedSeconds}s elapsed · This can take up to a minute
              {elapsedSeconds >= 20 ? " · Trying a backup model..." : ""}
            </p>
          )}

          {/* Split-view Review Screen */}
          {extracted && (
            <div className="grid gap-5 lg:grid-cols-12 items-start">
              {/* Left: Original Image / PDF */}
              <Card className="lg:col-span-5 lg:sticky lg:top-20 overflow-hidden">
                <CardHeader>
                  <CardTitle className="text-sm">Original Menu Source</CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-0">
                  {previewUrl ? (
                    previewMime === "application/pdf" ? (
                      <iframe
                        src={previewUrl}
                        title="Uploaded menu PDF"
                        className="w-full h-[540px] rounded-xl border"
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={previewUrl}
                        alt="Uploaded menu source"
                        className="w-full max-h-[600px] object-contain rounded-xl border bg-zinc-100 dark:bg-zinc-950"
                      />
                    )
                  ) : (
                    <div className="h-64 flex items-center justify-center rounded-xl border border-dashed text-xs text-zinc-400">
                      Parsed from CSV / manual input
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Right: Editable Extraction Table */}
              <Card className="lg:col-span-7">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      2. Review &amp; Fix Extracted Data
                    </CardTitle>
                    <p className="text-xs text-zinc-500">
                      Rows flagged in amber need verification before importing.
                    </p>
                  </div>
                  <Button
                    onClick={handleImportDrafts}
                    disabled={importing}
                    size="sm"
                  >
                    {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                    Import as Drafts
                  </Button>
                </CardHeader>
                <CardContent className="space-y-6">
                  {extracted.categories.map((cat, catIdx) => (
                    <div key={catIdx} className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Input
                          value={cat.name}
                          onChange={(e) => {
                            const next = structuredClone(extracted);
                            next.categories[catIdx].name = e.target.value;
                            setExtracted(next);
                          }}
                          className="font-bold h-9 max-w-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => addRow(catIdx)}
                        >
                          <Plus className="h-3.5 w-3.5" /> Row
                        </Button>
                      </div>

                      <div className="space-y-2">
                        {cat.items.map((item, itemIdx) => {
                          const uncertain =
                            (item.confidence_notes?.length ?? 0) > 0 ||
                            item.price <= 0;
                          const isExisting = existingNames.has(
                            item.name.trim().toLowerCase()
                          );

                          return (
                            <div
                              key={itemIdx}
                              className={cn(
                                "rounded-xl border p-3 space-y-2",
                                uncertain
                                  ? "border-amber-400 bg-amber-50/70 dark:bg-amber-950/20"
                                  : "border-zinc-200 dark:border-zinc-800"
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  {uncertain && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                                      <AlertTriangle className="h-3.5 w-3.5" />
                                      {item.confidence_notes.join(" • ") ||
                                        "Check price"}
                                    </span>
                                  )}
                                  <Badge
                                    variant={isExisting ? "default" : "success"}
                                    className="text-[10px]"
                                  >
                                    {isExisting ? "Matches existing" : "New dish"}
                                  </Badge>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => deleteRow(catIdx, itemIdx)}
                                  aria-label="Delete row"
                                  className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                <Input
                                  className="sm:col-span-5 h-9 text-sm"
                                  value={item.name}
                                  onChange={(e) =>
                                    updateItemField(catIdx, itemIdx, {
                                      name: e.target.value,
                                    })
                                  }
                                />
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  className="sm:col-span-3 h-9 text-sm"
                                  value={item.price}
                                  onChange={(e) =>
                                    updateItemField(catIdx, itemIdx, {
                                      price: Number(e.target.value) || 0,
                                    })
                                  }
                                />
                                <Select
                                  className="sm:col-span-4 h-9 text-sm"
                                  value={item.diet}
                                  onChange={(e) =>
                                    updateItemField(catIdx, itemIdx, {
                                      diet: e.target.value as DietType,
                                    })
                                  }
                                >
                                  <option value="veg">Veg</option>
                                  <option value="non_veg">Non-Veg</option>
                                  <option value="egg">Egg</option>
                                  <option value="vegan">Vegan</option>
                                </Select>
                              </div>

                              <Input
                                placeholder="Description..."
                                className="h-8 text-xs"
                                value={item.description}
                                onChange={(e) =>
                                  updateItemField(catIdx, itemIdx, {
                                    description: e.target.value,
                                  })
                                }
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Upload History */}
          {recentUploads.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Recent Upload History</CardTitle>
              </CardHeader>
              <CardContent className="text-xs space-y-2">
                {recentUploads.map((u) => (
                  <div key={u.id} className="space-y-2 border-b border-zinc-100 pb-2 dark:border-zinc-800">
                    <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <span className="block truncate">{u.file_url}</span>
                      {u.provider && <span className="text-[11px] text-zinc-500">Provider: {u.provider}</span>}
                      {u.status === "failed" && u.error && <span className="block truncate text-[11px] text-zinc-500">Attempts: {u.error}</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={u.status === "failed" ? "destructive" : "default"}>
                        {u.status}
                      </Badge>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => benchmarkUpload(u.id)}
                        disabled={Boolean(benchmarkingUploadId) || extracting}
                      >
                        {benchmarkingUploadId === u.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {benchmarkingUploadId === u.id ? "Benchmarking…" : "Benchmark models"}
                      </Button>
                      {u.status === "failed" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            const controller = new AbortController();
                            extractionController.current = controller;
                            setElapsedSeconds(0);
                            setExtracting(true);
                            setError(null);
                            setErrorCode(null);
                            setErrorDetail(null);
                            setAttemptDiagnostic(null);
                            try {
                              const res = await fetch("/api/extract-menu", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ uploadId: u.id }),
                                signal: controller.signal,
                              });
                              let json: { code?: string; error?: string; detail?: string; signedUrl?: string; uploadId?: string; extracted?: ExtractedMenu; provider?: string; attempt?: number; attempts?: Array<{ provider: string; attempt: number; outcome: string }> };
                              try {
                                json = await res.json();
                              } catch {
                                const code = res.status === 413 ? "BODY_TOO_LARGE" : "EXTRACTION_RESPONSE_INVALID";
                                setErrorCode(code);
                                setErrorDetail(null);
                                throw new Error(res.status === 413
                                  ? "Upload request is too large. Choose a smaller file."
                                  : "The extraction service returned an unreadable response.");
                              }
                              if (!res.ok) {
                                setErrorCode(typeof json.code === "string" ? json.code : "EXTRACTION_FAILED");
                                setErrorDetail(typeof json.detail === "string" ? json.detail : null);
                                setAttemptDiagnostic(formatAttemptDiagnostic(json.attempts));
                                throw new Error(typeof json.error === "string" ? json.error : "Re-extraction failed");
                              }
                              setPreviewUrl(json.signedUrl || u.file_url);
                              setPreviewMime(u.file_url.endsWith(".pdf") ? "application/pdf" : "image/jpeg");
                              setUploadId(json.uploadId || u.id);
                              setExtracted(json.extracted as ExtractedMenu);
                              setExtractionSources(json.provider ? [{ provider: json.provider, attempt: json.attempt ?? 0 }] : []);
                              setMessage("Re-extraction complete! Review and import as drafts.");
                              router.refresh();
                            } catch (err) {
                              if (controller.signal.aborted) {
                                setError("Extraction canceled. This upload remains available to retry.");
                                router.refresh();
                                return;
                              }
                              setErrorCode((current) => current ?? "EXTRACTION_FAILED");
                              setError(err instanceof Error ? err.message : "Re-extraction failed");
                            } finally {
                              if (extractionController.current === controller) extractionController.current = null;
                              setExtracting(false);
                            }
                          }}
                          disabled={extracting}
                        >
                          {extracting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            "Retry"
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                  {benchmarkResult?.uploadId === u.id && (
                    <pre role="status" className="overflow-x-auto whitespace-pre-wrap rounded-md border border-zinc-200 p-2 text-[11px] dark:border-zinc-800">
                      {benchmarkResult.text}
                    </pre>
                  )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {mode === "csv" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              CSV Fallback &amp; Bulk Spreadsheet Import
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-zinc-500">
              Format: <code>category,name,description,price,diet</code> (diet:
              veg | non_veg | egg | vegan)
            </p>
            <Textarea
              rows={10}
              className="font-mono text-xs"
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
            <Button onClick={handleParseCsv}>
              Parse CSV into Review Table
            </Button>
          </CardContent>
        </Card>
      )}

      {mode === "nfc" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">NFC Tag &amp; QR Helper</CardTitle>
            </CardHeader>
            <CardContent>
              <QrCodeCard
                slug={restaurant.slug}
                restaurantName={restaurant.name}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Slug Management</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSlugSave} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="dev-slug">Menu URL Slug</Label>
                  <Input
                    id="dev-slug"
                    value={slugInput}
                    onChange={(e) => setSlugInput(e.target.value)}
                  />
                  <p className="text-xs text-zinc-500">
                    Changing the slug automatically preserves a redirect from the
                    old slug in <code>slug_redirects</code> so existing NFC
                    cards never break.
                  </p>
                </div>
                <Button type="submit" variant="outline">
                  Update Slug
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
