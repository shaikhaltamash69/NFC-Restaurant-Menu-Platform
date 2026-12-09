"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  History,
  ImageOff,
  ImagePlus,
  Loader2,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  removeStaffMemberAction,
  removeRestaurantImageAction,
  updateRestaurantProfileAction,
} from "@/app/actions/admin";
import { createStaffInviteAction, refreshStaffInviteLinkAction, revokeStaffInviteAction } from "@/app/actions/access";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ImageUploadError, uploadRestaurantImage } from "@/lib/image-upload";
import { resolveAssetUrl } from "@/lib/asset-url";
import { getProfileHints } from "@/lib/profile-hints";
import { getLegacyThemeControls } from "@/lib/theme-schema";
import type {
  AuditLog,
  Restaurant,
  RestaurantMember,
  UserRole,
} from "@/types/database";

const PRESET_COLORS = [
  "#c2410c",
  "#b91c1c",
  "#047857",
  "#1d4ed8",
  "#7c3aed",
  "#18181b",
];

export function ProfileManager({
  restaurant,
  effectiveRole,
  members,
  canManageStaffInvites,
  staffInvites,
  auditLogs,
}: {
  restaurant: Restaurant;
  effectiveRole: UserRole;
  members: Array<RestaurantMember & { profile?: { full_name: string | null } }>;
  canManageStaffInvites: boolean;
  staffInvites: Array<{ id: string; email: string; expires_at: string }>;
  auditLogs: AuditLog[];
}) {
  const router = useRouter();
  const isStaffOnly = effectiveRole === "staff";

  const [name, setName] = React.useState(restaurant.name);
  const [description, setDescription] = React.useState(restaurant.description ?? "");
  const [cuisineText, setCuisineText] = React.useState(
    (restaurant.cuisine ?? []).join(", ")
  );
  const [address, setAddress] = React.useState(restaurant.address ?? "");
  const [city, setCity] = React.useState(restaurant.city ?? "");
  const [phone, setPhone] = React.useState(restaurant.phone ?? "");
  const [whatsapp, setWhatsapp] = React.useState(restaurant.whatsapp ?? "");
  const [googleMapsUrl, setGoogleMapsUrl] = React.useState(
    restaurant.google_maps_url ?? ""
  );
  const [instagramUrl, setInstagramUrl] = React.useState(
    restaurant.instagram_url ?? ""
  );
  const [websiteUrl, setWebsiteUrl] = React.useState(restaurant.website_url ?? "");
  const [openingHoursText, setOpeningHoursText] = React.useState(
    Object.values(restaurant.opening_hours ?? {})[0] ?? ""
  );
  const [logoUrl, setLogoUrl] = React.useState<string | null>(restaurant.logo_url);
  const [coverUrl, setCoverUrl] = React.useState<string | null>(
    restaurant.cover_url
  );
  const logoPreviewUrl = resolveAssetUrl(logoUrl);
  const coverPreviewUrl = resolveAssetUrl(coverUrl);
  const legacyThemeControls = getLegacyThemeControls(restaurant.theme);
  const [primaryColor, setPrimaryColor] = React.useState(legacyThemeControls.primary);
  const [font, setFont] = React.useState<"inter" | "plus_jakarta" | "playfair" | "dm_sans">(legacyThemeControls.font);
  const [showSoldOut, setShowSoldOut] = React.useState(restaurant.show_sold_out);

  const [staffEmail, setStaffEmail] = React.useState("");
  const [staffInviteLink, setStaffInviteLink] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [uploadErrorCode, setUploadErrorCode] = React.useState<string | null>(null);
  const [uploadErrorDetail, setUploadErrorDetail] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [showPreview, setShowPreview] = React.useState(false);
  const [profileHintsDismissed, setProfileHintsDismissed] = React.useState(false);
  const profileHints = React.useMemo(() => getProfileHints({
    name,
    address,
    city,
    instagramUrl,
    websiteUrl,
  }), [name, address, city, instagramUrl, websiteUrl]);

  async function handleUpload(
    kind: "logos" | "covers",
    file: File
  ) {
    setUploading(true);
    setError(null);
    setUploadErrorCode(null);
    setUploadErrorDetail(null);
    try {
      const url = await uploadRestaurantImage(restaurant.id, kind, file);
      if (kind === "logos") setLogoUrl(url);
      else setCoverUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setUploadErrorCode(err instanceof ImageUploadError ? err.code : null);
      setUploadErrorDetail(err instanceof ImageUploadError ? err.detail ?? null : null);
    } finally {
      setUploading(false);
    }
  }

  async function handleRemoveImage(kind: "logos" | "covers") {
    setUploading(true);
    setError(null);
    setUploadErrorCode(null);
    setUploadErrorDetail(null);
    try {
      const currentKey = kind === "logos" ? logoUrl : coverUrl;
      await removeRestaurantImageAction({
        field: kind === "logos" ? "logo" : "cover",
        key: currentKey ?? undefined,
      });
      if (kind === "logos") setLogoUrl(null);
      else setCoverUrl(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove image.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setError(null);
    setUploadErrorCode(null);
    setUploadErrorDetail(null);
    setFieldErrors({});
    try {
      const result = await updateRestaurantProfileAction({
        name,
        description,
        cuisine: cuisineText.split(",").map(s => s.trim()).filter(Boolean),
        address,
        city,
        phone,
        whatsapp,
        googleMapsUrl,
        instagramUrl,
        websiteUrl,
        logoUrl,
        coverUrl,
        themeColor: primaryColor.toLowerCase() === legacyThemeControls.primary.toLowerCase() ? undefined : primaryColor,
        themeFont: font === legacyThemeControls.font ? undefined : font,
      });
      
      if (result.ok) {
        setMsg("Restaurant profile updated & menu revalidated!");
        router.refresh();
      } else if (result.errors) {
        setFieldErrors(result.errors);
        setError("Please fix validation errors below");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  }

  async function handleInviteStaff(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMsg(null);
    try {
      const result = await createStaffInviteAction(staffEmail);
      setStaffEmail("");
      setStaffInviteLink(result.link);
      setMsg("Staff invitation created. Copy the link now; it is shown only once.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleRefreshStaffInvite(id: string) {
    setSaving(true);
    setError(null);
    try {
      const result = await refreshStaffInviteLinkAction(id);
      setStaffInviteLink(result.link);
      await navigator.clipboard.writeText(result.link);
      setMsg("A new link was copied. The previous link is no longer valid.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not copy a new invitation link.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRevokeStaffInvite(id: string) {
    setSaving(true);
    try {
      await revokeStaffInviteAction(id);
      setMsg("Staff invitation revoked.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke invitation.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveStaff(userId: string) {
    if (!confirm("Remove this staff member?")) return;
    await removeStaffMemberAction(userId);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Restaurant Profile</h1>
          <p className="text-sm text-zinc-500">
            Branding, contact links, theme &amp; staff permissions
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowPreview((p) => !p)}
          >
            {showPreview ? "Hide Preview" : "Live Preview"}
          </Button>
          <a
            href={`/r/${restaurant.slug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button size="sm">
              <ExternalLink className="h-3.5 w-3.5" />
              Open Menu
            </Button>
          </a>
        </div>
      </div>

      {profileHints.length > 0 && !profileHintsDismissed && (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-semibold">Quick profile check</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {profileHints.map((hint) => <li key={hint}>{hint}</li>)}
              </ul>
            </div>
            <button type="button" onClick={() => setProfileHintsDismissed(true)} className="min-h-11 shrink-0 rounded-lg px-3 font-medium underline">Dismiss</button>
          </div>
        </div>
      )}

      {showPreview && (
        <Card className="overflow-hidden">
          <div className="p-3 bg-zinc-100 dark:bg-zinc-800 text-xs font-medium flex justify-between items-center">
            <span>Mobile Preview (/r/{restaurant.slug})</span>
            <span className="text-zinc-500">390px viewport</span>
          </div>
          <div className="p-4 flex justify-center bg-zinc-200/70 dark:bg-zinc-950">
            <iframe
              src={`/r/${restaurant.slug}`}
              title="Customer menu preview"
              className="w-[390px] h-[640px] rounded-3xl border-4 border-zinc-800 bg-white shadow-xl"
            />
          </div>
        </Card>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">
          {error}
          {uploadErrorCode && <p className="mt-1 text-xs text-red-600/80 dark:text-red-300/70">Code: {uploadErrorCode}</p>}
          {uploadErrorDetail && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{uploadErrorDetail}</p>}
        </div>
      )}
      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      <form onSubmit={handleSaveProfile} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Brand &amp; Theme</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              {/* Logo Upload */}
              <div className="space-y-2">
                <Label>Logo</Label>
                <div className="flex items-center gap-3">
                  {logoUrl && logoPreviewUrl ? (
                    <div className="relative h-14 w-14 rounded-xl overflow-hidden border">
                      <Image src={logoPreviewUrl} alt="Logo" fill sizes="56px" className="object-cover" />
                    </div>
                  ) : logoUrl ? <div className="grid h-14 w-14 place-items-center rounded-xl border text-zinc-400" title="Image preview unavailable"><ImageOff className="h-5 w-5" aria-hidden="true" /></div> : null}
                  <label className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 px-3 py-3 text-xs font-medium cursor-pointer">
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                    <span>{uploading ? "Uploading..." : "Upload Logo"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isStaffOnly || uploading}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.currentTarget.value = "";
                        if (f) handleUpload("logos", f);
                      }}
                    />
                  </label>
                  {logoUrl && <Button type="button" variant="ghost" disabled={uploading || isStaffOnly} onClick={() => handleRemoveImage("logos")}>Remove image</Button>}
                </div>
              </div>

              {/* Cover Upload */}
              <div className="space-y-2">
                <Label>Cover Banner</Label>
                <div className="flex items-center gap-3">
                  {coverUrl && coverPreviewUrl ? (
                    <div className="relative h-14 w-24 rounded-xl overflow-hidden border">
                      <Image src={coverPreviewUrl} alt="Cover" fill sizes="96px" className="object-cover" />
                    </div>
                  ) : coverUrl ? <div className="grid h-14 w-24 place-items-center rounded-xl border text-zinc-400" title="Image preview unavailable"><ImageOff className="h-5 w-5" aria-hidden="true" /></div> : null}
                  <label className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 px-3 py-3 text-xs font-medium cursor-pointer">
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                    <span>{uploading ? "Uploading..." : "Upload Cover"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isStaffOnly || uploading}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.currentTarget.value = "";
                        if (f) handleUpload("covers", f);
                      }}
                    />
                  </label>
                  {coverUrl && <Button type="button" variant="ghost" disabled={uploading || isStaffOnly} onClick={() => handleRemoveImage("covers")}>Remove image</Button>}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="rest-name">Restaurant Name</Label>
                <Input
                  id="rest-name"
                  required
                  disabled={isStaffOnly}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rest-cuisine">Cuisines (comma separated)</Label>
                <Input
                  id="rest-cuisine"
                  disabled={isStaffOnly}
                  placeholder="North Indian, Mughlai, Chinese"
                  value={cuisineText}
                  onChange={(e) => setCuisineText(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rest-desc">Tagline / Description</Label>
              <Textarea
                id="rest-desc"
                rows={2}
                disabled={isStaffOnly}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Accent Color</Label>
                <div className="flex items-center gap-2 flex-wrap">
                  {PRESET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      disabled={isStaffOnly}
                      onClick={() => setPrimaryColor(hex)}
                      aria-label={`Select color ${hex}`}
                      className={`h-8 w-8 rounded-full border-2 cursor-pointer ${
                        primaryColor.toLowerCase() === hex
                          ? "border-zinc-900 dark:border-white scale-110"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    disabled={isStaffOnly}
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-8 w-10 rounded cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rest-font">Typography Preset</Label>
                <Select
                  id="rest-font"
                  disabled={isStaffOnly}
                  value={font}
                  onChange={(e) => setFont(e.target.value as typeof font)}
                >
                  <option value="inter">Inter (Clean Modern)</option>
                  <option value="plus_jakarta">Plus Jakarta Sans (Warm Bistro)</option>
                  <option value="playfair">Playfair Display (Fine Dining)</option>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-zinc-50 dark:bg-zinc-800/60 px-3.5 py-2.5">
              <div>
                <p className="text-sm font-medium">Show Sold-Out Items</p>
                <p className="text-xs text-zinc-500">
                  When off, sold-out dishes are hidden from customers
                </p>
              </div>
              <Switch
                checked={showSoldOut}
                onCheckedChange={setShowSoldOut}
                disabled={isStaffOnly}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Location, Hours &amp; Links</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="rest-addr">Address</Label>
                <Input
                  id="rest-addr"
                  disabled={isStaffOnly}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rest-city">City</Label>
                <Input
                  id="rest-city"
                  disabled={isStaffOnly}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="rest-phone">Phone</Label>
                <Input
                  id="rest-phone"
                  disabled={isStaffOnly}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rest-wa">WhatsApp</Label>
                <Input
                  id="rest-wa"
                  disabled={isStaffOnly}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                />
                <p className="text-xs text-zinc-500">10-digit number, we add +91.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rest-hours">Opening Hours</Label>
                <Input
                  id="rest-hours"
                  disabled={isStaffOnly}
                  placeholder="11:30 AM – 11:30 PM"
                  value={openingHoursText}
                  onChange={(e) => setOpeningHoursText(e.target.value)}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="rest-maps">Google Maps URL</Label>
                <Input
                  id="rest-maps"
                  disabled={isStaffOnly}
                  value={googleMapsUrl}
                  onChange={(e) => { setGoogleMapsUrl(e.target.value); setFieldErrors((prev) => ({ ...prev, googleMapsUrl: "" })); }}
                  className={fieldErrors.googleMapsUrl ? "border-red-500" : ""}
                />
                {fieldErrors.googleMapsUrl && (
                  <p className="text-xs text-red-600">{fieldErrors.googleMapsUrl}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rest-ig">Instagram URL</Label>
                <Input
                  id="rest-ig"
                  disabled={isStaffOnly}
                  value={instagramUrl}
                  placeholder="@username or instagram.com/username"
                  onChange={(e) => { setInstagramUrl(e.target.value); setFieldErrors((prev) => ({ ...prev, instagramUrl: "" })); }}
                  className={fieldErrors.instagramUrl ? "border-red-500" : ""}
                />
                {fieldErrors.instagramUrl && (
                  <p className="text-xs text-red-600">{fieldErrors.instagramUrl}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rest-web">Website URL</Label>
                <Input
                  id="rest-web"
                  disabled={isStaffOnly}
                  value={websiteUrl}
                  onChange={(e) => { setWebsiteUrl(e.target.value); setFieldErrors((prev) => ({ ...prev, websiteUrl: "" })); }}
                  className={fieldErrors.websiteUrl ? "border-red-500" : ""}
                />
                {fieldErrors.websiteUrl && (
                  <p className="text-xs text-red-600">{fieldErrors.websiteUrl}</p>
                )}
              </div>
            </div>

          </CardContent>
        </Card>
        {!isStaffOnly && (
          <div className="flex flex-col gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-zinc-500">One save updates the branding, theme, and location details above.</p>
            <Button type="submit" disabled={saving || uploading} className="w-full sm:w-auto">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Profile
            </Button>
          </div>
        )}
      </form>

      {/* Staff Accounts (P1) */}
      {!isStaffOnly && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[var(--primary)]" />
              Team &amp; Staff Accounts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {canManageStaffInvites && <>
            <form onSubmit={handleInviteStaff} className="flex flex-col sm:flex-row gap-2">
              <Input
                type="email"
                required
                placeholder="staff@restaurant.in"
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
              />
              <Button type="submit" disabled={saving} className="shrink-0">
                Invite Staff
              </Button>
            </form>
            <p className="text-xs text-zinc-500">
              Staff members can toggle dish availability (Available / Sold out) and Daily Specials, but cannot edit prices or offers.
            </p>
            </>}
            {canManageStaffInvites && staffInviteLink && <div className="flex flex-col gap-2 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800 sm:flex-row"><Input readOnly aria-label="New staff invite link" value={staffInviteLink} /><Button type="button" variant="outline" onClick={() => navigator.clipboard.writeText(staffInviteLink)}>Copy link</Button></div>}
            {canManageStaffInvites && staffInvites.length > 0 && <div className="space-y-2"><h3 className="text-sm font-semibold">Open staff invitations</h3>{staffInvites.map((invite) => <div key={invite.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800"><span>{invite.email} · expires {new Date(invite.expires_at).toLocaleString()}</span><div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => handleRefreshStaffInvite(invite.id)}>Copy fresh link</Button><Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => handleRevokeStaffInvite(invite.id)}>Revoke</Button></div></div>)}</div>}
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {members.map((m) => (
                <div
                  key={m.user_id}
                  className="py-2.5 flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium">
                      {m.profile?.full_name || m.user_id.slice(0, 8)}
                    </span>
                    <Badge variant={m.member_role === "owner" ? "accent" : "default"}>
                      {m.member_role}
                    </Badge>
                  </div>
                  {m.member_role === "staff" && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleRemoveStaff(m.user_id)}
                      aria-label="Remove staff member"
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Audit Log (P1) */}
      {auditLogs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <History className="h-4 w-4 text-[var(--primary)]" />
              Recent Menu Changes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2 flex items-center justify-between gap-2">
                  <span>
                    <strong className="capitalize">{log.action.replace("_", " ")}</strong>{" "}
                    on <code>{log.entity}</code>
                  </span>
                  <span className="text-zinc-500 shrink-0">
                    {new Date(log.created_at).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
