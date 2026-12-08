export type UserRole = "developer" | "owner" | "staff";
export type MemberRole = "owner" | "staff";
export type RestaurantStatus = "draft" | "active" | "suspended";
export type DietType = "veg" | "non_veg" | "egg" | "vegan";
export type ItemStatus = "draft" | "published";
export type DiscountType = "percent" | "flat";
export type OfferScope = "all" | "category" | "items";
export type TapSource = "nfc" | "qr" | "direct";
export type UploadStatus = "uploaded" | "processing" | "extracted" | "imported" | "failed";

export type RestaurantTheme = import("@/lib/theme-schema").RestaurantTheme | {
  primary: string;
  font: "inter" | "plus_jakarta" | "playfair" | "dm_sans";
};

export interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  cuisine: string[];
  logo_url: string | null;
  cover_url: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  whatsapp: string | null;
  google_maps_url: string | null;
  instagram_url: string | null;
  website_url: string | null;
  opening_hours: Record<string, string>;
  theme: RestaurantTheme;
  currency: string;
  status: RestaurantStatus;
  show_sold_out: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface RestaurantMember {
  restaurant_id: string;
  user_id: string;
  member_role: MemberRole;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  restaurant_id: string;
  name: string;
  name_i18n: Record<string, string>;
  sort_order: number;
  is_visible: boolean;
  available_from: string | null;
  available_to: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ItemVariant {
  id: string;
  item_id: string;
  label: string;
  price: number;
  sort_order: number;
}

export interface ItemAddon {
  id: string;
  item_id: string;
  label: string;
  price: number;
  sort_order: number;
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  category_id: string;
  name: string;
  name_i18n: Record<string, string>;
  description: string | null;
  description_i18n: Record<string, string>;
  base_price: number;
  image_url: string | null;
  diet: DietType;
  spice_level: number | null;
  tags: string[];
  allergens: string[];
  is_available: boolean;
  is_visible: boolean;
  sort_order: number;
  status: ItemStatus;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  variants?: ItemVariant[];
  addons?: ItemAddon[];
}

export interface OfferTarget {
  id: string;
  offer_id: string;
  category_id: string | null;
  item_id: string | null;
}

export interface Offer {
  id: string;
  restaurant_id: string;
  title: string;
  description: string | null;
  discount_type: DiscountType;
  discount_value: number;
  scope: OfferScope;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  targets?: OfferTarget[];
}

export interface DailySpecial {
  id: string;
  restaurant_id: string;
  item_id: string | null;
  title: string;
  description: string | null;
  image_url: string | null;
  valid_date: string;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MenuUpload {
  id: string;
  restaurant_id: string;
  file_url: string;
  file_type: string;
  status: UploadStatus;
  extracted_json: unknown;
  provider?: string | null;
  error: string | null;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MenuView {
  id: string;
  restaurant_id: string;
  viewed_at: string;
  source: TapSource;
  user_agent: string | null;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  restaurant_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  diff: Record<string, unknown> | null;
  created_at: string;
}

export interface PublicMenuData {
  restaurant: Restaurant;
  categories: Category[];
  items: MenuItem[];
  offers: Offer[];
  specials: DailySpecial[];
  isDemoFallback?: boolean;
}
