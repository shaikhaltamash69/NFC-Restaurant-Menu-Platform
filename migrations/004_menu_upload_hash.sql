-- Migration: Add file_hash column to menu_uploads for caching
-- Purpose: Cache AI extraction results by file hash to avoid redundant API calls

ALTER TABLE public.menu_uploads
  ADD COLUMN IF NOT EXISTS file_hash TEXT;

CREATE INDEX IF NOT EXISTS idx_menu_uploads_hash_restaurant 
  ON public.menu_uploads (file_hash, restaurant_id) 
  WHERE extracted_json IS NOT NULL;

COMMENT ON COLUMN public.menu_uploads.file_hash IS 'SHA-256 hash of file bytes for caching AI extraction results';
