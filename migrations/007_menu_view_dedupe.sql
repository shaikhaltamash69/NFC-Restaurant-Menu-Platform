-- Apply manually before deploying the matching application version.
ALTER TABLE public.menu_views
  ADD COLUMN IF NOT EXISTS fingerprint text,
  ADD COLUMN IF NOT EXISTS bucket bigint;

CREATE UNIQUE INDEX IF NOT EXISTS idx_menu_views_restaurant_fingerprint_bucket
  ON public.menu_views (restaurant_id, fingerprint, bucket)
  WHERE fingerprint IS NOT NULL;
