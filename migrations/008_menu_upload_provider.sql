-- Optional provenance for successful menu digitization runs.
-- Idempotent; this migration is intentionally not applied automatically.
ALTER TABLE public.menu_uploads
  ADD COLUMN IF NOT EXISTS provider text;
